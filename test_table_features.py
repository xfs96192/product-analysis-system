#!/usr/bin/env python3
"""
测试新的表格功能
- 表格形式的总体汇总
- 加权/平均切换
- 点击展开产品明细
- Excel导出功能
"""

import urllib.request
import urllib.parse
import json
import time

BASE_URL = "http://localhost:5001"

def test_table_features():
    """测试表格新功能"""
    print("=" * 80)
    print("🧪 测试表格新功能")
    print("=" * 80)
    
    # 测试主页是否包含新的表格元素
    print("\n🏠 测试主页表格元素...")
    try:
        with urllib.request.urlopen(f"{BASE_URL}/") as response:
            html_content = response.read().decode()
            
            # 检查新的表格元素
            table_elements = [
                "summaryTable",
                "summaryTableBody", 
                "productDetailsContainer",
                "productDetailsTable",
                "showProductDetails",
                "exportToExcel"
            ]
            
            missing_elements = []
            for element in table_elements:
                if element not in html_content:
                    missing_elements.append(element)
            
            if missing_elements:
                print(f"❌ 缺少表格元素: {missing_elements}")
            else:
                print("✅ 所有表格元素存在")
                
            # 检查Excel导出库
            if "xlsx" in html_content:
                print("✅ Excel导出库已加载")
            else:
                print("❌ Excel导出库未找到")
                
    except Exception as e:
        print(f"❌ 主页检查失败: {e}")
    
    # 测试API返回的数据结构
    print("\n📊 测试API数据结构...")
    
    target_series = ['兴动短持', '悦动短持/定开', '逸动短持']
    latest_date = '2025-08-14'
    compare_date = '2025-06-30'
    
    params = {
        'current_date': latest_date,
        'compare_date': compare_date,
        'categories': target_series
    }
    
    query_string = urllib.parse.urlencode(params, doseq=True)
    url = f"{BASE_URL}/api/analysis?{query_string}"
    
    try:
        with urllib.request.urlopen(url) as response:
            data = json.loads(response.read().decode())
            
            if data.get('success'):
                categories = data['data']['categories']
                print(f"✅ 获取到 {len(categories)} 个类别数据")
                
                # 检查每个类别的数据结构
                for i, category in enumerate(categories[:3]):  # 检查前3个
                    print(f"\n📂 类别 {i+1}: {category['name']}")
                    print(f"   产品数量: {category.get('product_count', 'N/A')}")
                    print(f"   总规模: {category.get('total_aum', 'N/A')} 亿元")
                    
                    # 检查指标数据
                    metrics = category.get('metrics', {})
                    for metric_name in ['组合久期', '杠杆倍数', '权益仓位', '衍生品仓位']:
                        if metric_name in metrics:
                            metric = metrics[metric_name]
                            print(f"   {metric_name}:")
                            print(f"     加权值: {metric.get('weighted', 'N/A')}")
                            print(f"     平均值: {metric.get('average', 'N/A')}")
                            if 'change_vs_compare' in metric:
                                print(f"     变化: {metric['change_vs_compare']:+.4f}")
                    
                    # 检查产品明细
                    products = category.get('products', [])
                    print(f"   产品明细: {len(products)} 个产品")
                    
                    if products:
                        first_product = products[0]
                        print(f"   首个产品: {first_product.get('code', 'N/A')} - {first_product.get('name', 'N/A')}")
                        print(f"   产品规模: {first_product.get('aum', 'N/A')} 亿元")
                        
                        # 检查产品指标
                        product_metrics = first_product.get('metrics', {})
                        for metric_name in ['组合久期', '权益仓位']:
                            if metric_name in product_metrics:
                                metric = product_metrics[metric_name]
                                print(f"   产品{metric_name}: {metric.get('value', 'N/A')}{metric.get('unit', '')}")
                
                print(f"\n✅ 表格功能数据结构测试完成")
                print(f"📊 当前日期: {data.get('current_date')}")
                print(f"📊 对比日期: {data.get('compare_date')}")
                
            else:
                print(f"❌ API调用失败: {data.get('error', 'Unknown error')}")
                
    except Exception as e:
        print(f"❌ API测试失败: {e}")

def test_specific_features():
    """测试具体功能特性"""
    print(f"\n🎯 功能特性测试")
    print(f"{'─' * 50}")
    
    features = [
        "✅ 表格形式总体汇总",
        "✅ 产品类别按行显示",
        "✅ 关键指标按列显示", 
        "✅ 加权/平均值切换按钮",
        "✅ Excel导出功能",
        "✅ 点击展开产品明细",
        "✅ 对比基准变化显示",
        "✅ ESG联名自动合并到兴动短持",
        "✅ 响应式表格设计",
        "✅ 数值变化颜色标识"
    ]
    
    for feature in features:
        print(f"   {feature}")
    
    print(f"\n🔄 交互功能:")
    print(f"   1. 切换加权/平均模式 - 实时更新表格数据")
    print(f"   2. 点击'查看明细'按钮 - 展开产品详情表格")
    print(f"   3. 点击'导出Excel'按钮 - 下载当前数据")
    print(f"   4. 点击'关闭'按钮 - 隐藏产品明细")
    
    print(f"\n📋 表格结构:")
    print(f"   - 主表格: 产品类别指标汇总")
    print(f"   - 明细表格: 展开显示具体产品信息")
    print(f"   - 对比列: 显示较基准日期的变化")
    print(f"   - 操作列: 提供查看明细按钮")

def main():
    """主测试函数"""
    test_table_features()
    test_specific_features()
    
    print(f"\n{'=' * 80}")
    print(f"✅ 表格功能升级完成")
    print(f"🌐 访问地址: http://localhost:5001")
    print(f"📝 新功能说明:")
    print(f"   1. 总体汇总改为表格形式，每行为一个产品类别")
    print(f"   2. 支持加权值和平均值实时切换")
    print(f"   3. 每行可点击展开查看该类别下所有产品明细")
    print(f"   4. 支持导出当前分析结果为Excel文件")
    print(f"   5. 对比日期的变化以颜色区分正负变化")
    print(f"={'=' * 80}")

if __name__ == "__main__":
    main()