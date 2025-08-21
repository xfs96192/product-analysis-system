#!/usr/bin/env python3
"""
产品指标分析网站功能测试脚本
验证API接口和核心功能
"""

import urllib.request
import urllib.parse
import json
import time

BASE_URL = "http://localhost:5001"

def test_api_endpoint(endpoint, description):
    """测试API端点"""
    print(f"\n📝 测试: {description}")
    print(f"🔗 URL: {BASE_URL}{endpoint}")
    
    try:
        with urllib.request.urlopen(f"{BASE_URL}{endpoint}") as response:
            data = json.loads(response.read().decode())
            print(f"✅ 状态: 成功")
            return data
    except Exception as e:
        print(f"❌ 状态: 失败 - {e}")
        return None

def test_dates_api():
    """测试日期API"""
    data = test_api_endpoint("/api/dates", "获取可用日期列表")
    if data and data.get('success'):
        dates = data.get('dates', [])
        print(f"📅 可用日期数量: {len(dates)}")
        print(f"📅 最新日期: {data.get('latest')}")
        print(f"📅 最近5个日期: {dates[:5]}")
        return dates
    return []

def test_categories_api():
    """测试类别API"""
    data = test_api_endpoint("/api/categories", "获取产品类别列表")
    if data and data.get('success'):
        categories = data.get('categories', [])
        print(f"📂 产品类别数量: {len(categories)}")
        print(f"📂 类别列表: {categories}")
        return categories
    return []

def test_analysis_api(dates, categories):
    """测试分析API"""
    if not dates or not categories:
        print("\n❌ 无法测试分析API - 缺少日期或类别数据")
        return
    
    # 测试单一类别分析
    latest_date = dates[0]
    test_category = categories[0] if categories else None
    
    if test_category:
        print(f"\n📊 测试单一类别分析")
        params = {
            'current_date': latest_date,
            'categories': [test_category]
        }
        
        query_string = urllib.parse.urlencode(params, doseq=True)
        endpoint = f"/api/analysis?{query_string}"
        
        data = test_api_endpoint(endpoint, f"分析类别 '{test_category}' ({latest_date})")
        
        if data and data.get('success'):
            analysis_data = data.get('data', {})
            summary = analysis_data.get('summary', {})
            categories_data = analysis_data.get('categories', [])
            
            print(f"📈 总体统计:")
            print(f"   产品数量: {summary.get('product_count', 0)}")
            print(f"   总规模: {summary.get('total_aum', 0)} 亿元")
            
            print(f"📈 类别分析结果:")
            for cat_data in categories_data:
                print(f"   - {cat_data['name']}: {cat_data['product_count']}个产品, {cat_data['total_aum']}亿元")
                if cat_data.get('products'):
                    print(f"     产品明细数量: {len(cat_data['products'])}")
    
    # 测试多类别对比分析
    if len(categories) >= 2 and len(dates) >= 2:
        print(f"\n📊 测试多类别对比分析")
        params = {
            'current_date': latest_date,
            'compare_date': dates[1],
            'categories': categories[:3]  # 取前3个类别
        }
        
        query_string = urllib.parse.urlencode(params, doseq=True)
        endpoint = f"/api/analysis?{query_string}"
        
        data = test_api_endpoint(endpoint, f"多类别对比分析 ({latest_date} vs {dates[1]})")
        
        if data and data.get('success'):
            print(f"📈 对比分析成功")
            print(f"   当前日期: {data.get('current_date')}")
            print(f"   对比日期: {data.get('compare_date')}")

def test_specific_series():
    """测试特定系列分析 (与用户需求一致)"""
    print(f"\n🎯 测试特定系列分析")
    
    target_series = ['悦动短持/定开', '逸动短持', '含权定开/封闭', '灵动短持', '兴动短持']
    latest_date = '2025-08-14'
    compare_date = '2025-06-30'
    
    params = {
        'current_date': latest_date,
        'compare_date': compare_date,
        'categories': target_series
    }
    
    query_string = urllib.parse.urlencode(params, doseq=True)
    endpoint = f"/api/analysis?{query_string}"
    
    data = test_api_endpoint(endpoint, f"特定系列分析 ({latest_date} vs {compare_date})")
    
    if data and data.get('success'):
        analysis_data = data.get('data', {})
        categories_data = analysis_data.get('categories', [])
        
        print(f"🎯 特定系列分析结果:")
        for cat_data in categories_data:
            print(f"\n📂 {cat_data['name']}:")
            print(f"   产品数量: {cat_data['product_count']}")
            print(f"   总规模: {cat_data['total_aum']} 亿元")
            
            # 显示关键指标
            metrics = cat_data.get('metrics', {})
            for metric_name in ['组合久期', '杠杆倍数', '权益仓位', '衍生品仓位']:
                if metric_name in metrics:
                    metric = metrics[metric_name]
                    change_text = ""
                    if 'change_vs_compare' in metric:
                        change_text = f" (较{compare_date}: {metric['change_vs_compare']:+.4f})"
                    print(f"   {metric_name}: {metric['weighted']}{metric['unit']}{change_text}")

def test_home_page():
    """测试主页"""
    print(f"\n🏠 测试主页")
    try:
        with urllib.request.urlopen(f"{BASE_URL}/") as response:
            html_content = response.read().decode()
            if "产品指标分析系统" in html_content:
                print("✅ 主页加载成功")
                print("✅ 页面标题正确")
                
                # 检查关键元素
                key_elements = [
                    "analysisForm",
                    "currentDate", 
                    "compareDate",
                    "categoriesContainer",
                    "resultsContainer"
                ]
                
                missing_elements = []
                for element in key_elements:
                    if element not in html_content:
                        missing_elements.append(element)
                
                if missing_elements:
                    print(f"⚠️  缺少页面元素: {missing_elements}")
                else:
                    print("✅ 所有关键页面元素存在")
            else:
                print("❌ 主页内容错误")
    except Exception as e:
        print(f"❌ 主页加载失败: {e}")

def main():
    """主测试函数"""
    print("=" * 80)
    print("🧪 产品指标分析网站功能测试")
    print("=" * 80)
    
    # 等待服务器启动
    print("⏳ 等待服务器启动...")
    time.sleep(2)
    
    # 测试主页
    test_home_page()
    
    # 测试API接口
    print(f"\n📡 测试API接口")
    dates = test_dates_api()
    categories = test_categories_api()
    test_analysis_api(dates, categories)
    
    # 测试特定系列分析
    test_specific_series()
    
    print(f"\n{'=' * 80}")
    print("✅ 网站功能测试完成")
    print("🌐 网站地址: http://localhost:5001")
    print("📝 说明: ESG联名已自动合并到兴动短持系列")
    print("🎯 支持功能:")
    print("   - 多时点对比分析")
    print("   - 产品类别筛选")
    print("   - 平均值和加权值汇总")
    print("   - 可展开的产品明细")
    print("   - 图表可视化展示")
    print("=" * 80)

if __name__ == "__main__":
    main()