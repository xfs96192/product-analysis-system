#!/usr/bin/env python3
"""
产品指标分析网站 - Flask后端服务
提供RESTful API接口，支持多系列产品指标的动态对比分析
"""

from flask import Flask, jsonify, request, render_template
from flask_cors import CORS
import sqlite3
import pandas as pd
import numpy as np
from datetime import datetime, timedelta
import os
import logging

# 配置日志
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

app = Flask(__name__)
CORS(app)  # 允许跨域请求

# 数据库路径
DB_PATH = "/Users/fanshengxia/Desktop/周报V2/数据/数据库系统/financial_data.db"

def get_db_connection():
    """获取数据库连接"""
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row  # 返回字典格式
    return conn

def merge_esg_to_xingdong(data):
    """将ESG联名合并到兴动短持"""
    if 'parent_category' in data.columns or 'category' in data.columns:
        category_col = 'parent_category' if 'parent_category' in data.columns else 'category'
        data.loc[data[category_col] == 'ESG联名', category_col] = '兴动短持'
    return data

@app.route('/')
def index():
    """主页"""
    return render_template('index.html')

@app.route('/api/dates')
def get_available_dates():
    """获取可用的报告日期"""
    try:
        conn = get_db_connection()
        
        query = """
        SELECT DISTINCT report_date 
        FROM product_operations_detail 
        WHERE parent_child_flag IN ('非母子产品', '母产品')
          AND parent_category IS NOT NULL
          AND aum_billion IS NOT NULL
          AND aum_billion > 0
        ORDER BY report_date DESC
        """
        
        cursor = conn.execute(query)
        dates = [row[0] for row in cursor.fetchall()]
        conn.close()
        
        return jsonify({
            'success': True,
            'dates': dates,
            'latest': dates[0] if dates else None
        })
        
    except Exception as e:
        logger.error(f"获取日期列表失败: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500

@app.route('/api/categories')
def get_categories():
    """获取可用的母产品类别"""
    try:
        conn = get_db_connection()
        
        query = """
        SELECT DISTINCT parent_category 
        FROM product_operations_detail 
        WHERE parent_child_flag IN ('非母子产品', '母产品')
          AND parent_category IS NOT NULL
          AND aum_billion IS NOT NULL
          AND aum_billion > 0
        ORDER BY parent_category
        """
        
        cursor = conn.execute(query)
        categories = [row[0] for row in cursor.fetchall()]
        conn.close()
        
        # 将ESG联名合并到兴动短持的说明
        if 'ESG联名' in categories:
            categories = [cat for cat in categories if cat != 'ESG联名']
            if '兴动短持' not in categories:
                categories.append('兴动短持')
            categories.sort()
        
        return jsonify({
            'success': True,
            'categories': categories
        })
        
    except Exception as e:
        logger.error(f"获取类别列表失败: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500

@app.route('/api/analysis')
def get_analysis_data():
    """获取分析数据"""
    try:
        # 获取请求参数
        current_date = request.args.get('current_date')
        compare_date = request.args.get('compare_date')
        selected_categories = request.args.getlist('categories')
        
        if not current_date:
            return jsonify({'success': False, 'error': '请选择当前日期'}), 400
        
        conn = get_db_connection()
        
        # 基础查询SQL
        base_query = """
        SELECT 
            parent_category as category,
            product_code,
            product_name,
            aum_billion,
            duration,
            leverage,
            equity_position,
            derivative_position,
            duration_change_monthly,
            leverage_change_monthly,
            equity_change_monthly,
            product_manager,
            report_date
        FROM product_operations_detail
        WHERE report_date = ?
          AND parent_child_flag IN ('非母子产品', '母产品')
          AND parent_category IS NOT NULL
          AND aum_billion IS NOT NULL
          AND aum_billion > 0
        """
        
        # 获取当前数据
        current_data = pd.read_sql_query(base_query, conn, params=(current_date,))
        current_data = merge_esg_to_xingdong(current_data)
        
        # 获取对比数据（如果提供了对比日期）
        compare_data = None
        if compare_date:
            compare_data = pd.read_sql_query(base_query, conn, params=(compare_date,))
            compare_data = merge_esg_to_xingdong(compare_data)
        
        conn.close()
        
        # 筛选指定类别
        if selected_categories:
            current_data = current_data[current_data['category'].isin(selected_categories)]
            if compare_data is not None:
                compare_data = compare_data[compare_data['category'].isin(selected_categories)]
        
        # 计算分析结果
        analysis_result = calculate_analysis_metrics(
            current_data, compare_data, current_date, compare_date
        )
        
        return jsonify({
            'success': True,
            'data': analysis_result,
            'current_date': current_date,
            'compare_date': compare_date
        })
        
    except Exception as e:
        logger.error(f"分析数据获取失败: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500

def calculate_analysis_metrics(current_data, compare_data, current_date, compare_date):
    """计算分析指标"""
    try:
        results = {
            'categories': [],
            'summary': {}
        }
        
        if current_data.empty:
            return results
        
        # 定义指标配置
        fields_config = {
            'duration': {'name': '组合久期', 'decimals': 2, 'unit': '年'},
            'leverage': {'name': '杠杆倍数', 'decimals': 2, 'unit': '倍'},
            'equity_position': {'name': '权益仓位', 'decimals': 4, 'unit': '%'},
            'derivative_position': {'name': '衍生品仓位', 'decimals': 4, 'unit': '%'}
        }
        
        change_fields_config = {
            'duration_change_monthly': {'name': '久期变化(较上月)', 'decimals': 2, 'unit': ''},
            'leverage_change_monthly': {'name': '杠杆变化(较上月)', 'decimals': 2, 'unit': ''},
            'equity_change_monthly': {'name': '权益变化(较上月)', 'decimals': 4, 'unit': '%'}
        }
        
        # 按类别计算指标
        for category in sorted(current_data['category'].unique()):
            if pd.isna(category):
                continue
                
            category_current = current_data[current_data['category'] == category].copy()
            
            if len(category_current) == 0:
                continue
            
            category_result = {
                'name': category,
                'product_count': len(category_current),
                'total_aum': round(category_current['aum_billion'].sum(), 1),
                'metrics': {},
                'products': []
            }
            
            # 计算当前指标
            for field, config in fields_config.items():
                valid_data = category_current.dropna(subset=[field, 'aum_billion'])
                
                if len(valid_data) > 0:
                    # 平均值
                    avg_value = valid_data[field].mean()
                    # 加权值
                    weighted_value = (valid_data[field] * valid_data['aum_billion']).sum() / valid_data['aum_billion'].sum()
                    
                    metric_data = {
                        'average': round(avg_value, config['decimals']),
                        'weighted': round(weighted_value, config['decimals']),
                        'unit': config['unit']
                    }
                    
                    # 计算与对比日期的变化
                    if compare_data is not None and not compare_data.empty:
                        category_compare = compare_data[compare_data['category'] == category]
                        if len(category_compare) > 0:
                            valid_compare = category_compare.dropna(subset=[field, 'aum_billion'])
                            if len(valid_compare) > 0:
                                compare_weighted = (valid_compare[field] * valid_compare['aum_billion']).sum() / valid_compare['aum_billion'].sum()
                                metric_data['change_vs_compare'] = round(weighted_value - compare_weighted, config['decimals'])
                    
                    category_result['metrics'][config['name']] = metric_data
            
            # 计算月度变化指标
            for field, config in change_fields_config.items():
                valid_data = category_current.dropna(subset=[field, 'aum_billion'])
                
                if len(valid_data) > 0:
                    weighted_change = (valid_data[field] * valid_data['aum_billion']).sum() / valid_data['aum_billion'].sum()
                    category_result['metrics'][config['name']] = {
                        'weighted': round(weighted_change, config['decimals']),
                        'unit': config['unit']
                    }
            
            # 添加产品明细
            for _, product in category_current.iterrows():
                product_detail = {
                    'code': product['product_code'],
                    'name': product['product_name'],
                    'aum': round(product['aum_billion'], 1),
                    'manager': product['product_manager'],
                    'metrics': {}
                }
                
                # 添加各项指标
                for field, config in fields_config.items():
                    if pd.notna(product[field]):
                        product_detail['metrics'][config['name']] = {
                            'value': round(product[field], config['decimals']),
                            'unit': config['unit']
                        }
                
                category_result['products'].append(product_detail)
            
            # 按规模排序产品
            category_result['products'].sort(key=lambda x: x['aum'], reverse=True)
            
            results['categories'].append(category_result)
        
        # 计算总体汇总
        if len(current_data) > 0:
            total_aum = current_data['aum_billion'].sum()
            
            summary_result = {
                'product_count': len(current_data),
                'total_aum': round(total_aum, 1),
                'metrics': {}
            }
            
            # 计算总体加权指标
            for field, config in fields_config.items():
                valid_data = current_data.dropna(subset=[field, 'aum_billion'])
                
                if len(valid_data) > 0:
                    weighted_value = (valid_data[field] * valid_data['aum_billion']).sum() / valid_data['aum_billion'].sum()
                    
                    metric_data = {
                        'weighted': round(weighted_value, config['decimals']),
                        'unit': config['unit']
                    }
                    
                    # 计算与对比日期的变化
                    if compare_data is not None and not compare_data.empty:
                        valid_compare = compare_data.dropna(subset=[field, 'aum_billion'])
                        if len(valid_compare) > 0:
                            compare_weighted = (valid_compare[field] * valid_compare['aum_billion']).sum() / valid_compare['aum_billion'].sum()
                            metric_data['change_vs_compare'] = round(weighted_value - compare_weighted, config['decimals'])
                    
                    summary_result['metrics'][config['name']] = metric_data
            
            # 计算总体月度变化
            for field, config in change_fields_config.items():
                valid_data = current_data.dropna(subset=[field, 'aum_billion'])
                
                if len(valid_data) > 0:
                    weighted_change = (valid_data[field] * valid_data['aum_billion']).sum() / valid_data['aum_billion'].sum()
                    summary_result['metrics'][config['name']] = {
                        'weighted': round(weighted_change, config['decimals']),
                        'unit': config['unit']
                    }
            
            results['summary'] = summary_result
        
        return results
        
    except Exception as e:
        logger.error(f"计算分析指标失败: {e}")
        raise e

@app.route('/api/time_series')
def get_time_series_data():
    """获取时间序列数据"""
    try:
        # 获取请求参数
        category_name = request.args.get('category')
        current_date = request.args.get('current_date')
        mode = request.args.get('mode', 'weighted')  # weighted 或 average
        
        if not category_name:
            return jsonify({'success': False, 'error': '请选择产品类别'}), 400
        
        if not current_date:
            return jsonify({'success': False, 'error': '请提供当前日期'}), 400
        
        conn = get_db_connection()
        
        # 获取可用日期列表（最近12个期间）
        dates_query = """
        SELECT DISTINCT report_date 
        FROM product_operations_detail 
        WHERE parent_category = ?
        ORDER BY report_date DESC 
        LIMIT 12
        """
        
        available_dates = pd.read_sql_query(dates_query, conn, params=[category_name])
        
        if available_dates.empty:
            conn.close()
            return jsonify({'success': False, 'error': f'未找到类别 {category_name} 的数据'}), 404
        
        # 按日期升序排列用于显示
        date_list = sorted(available_dates['report_date'].tolist())
        
        time_series_data = []
        
        for report_date in date_list:
            # 查询该日期该类别的所有产品数据
            query = """
            SELECT 
                product_code,
                product_name,
                aum_billion,
                duration,
                leverage,
                equity_position,
                derivative_position
            FROM product_operations_detail 
            WHERE parent_category = ? 
              AND report_date = ?
              AND aum_billion > 0
            ORDER BY product_code
            """
            
            period_data = pd.read_sql_query(query, conn, params=[category_name, report_date])
            
            if not period_data.empty:
                period_metrics = {}
                
                # 计算各指标的加权和平均值
                for field in ['duration', 'leverage', 'equity_position', 'derivative_position']:
                    valid_data = period_data.dropna(subset=[field, 'aum_billion'])
                    
                    if len(valid_data) > 0:
                        # 加权平均
                        weighted_avg = (valid_data[field] * valid_data['aum_billion']).sum() / valid_data['aum_billion'].sum()
                        # 简单平均
                        simple_avg = valid_data[field].mean()
                        
                        period_metrics[field] = {
                            'weighted': weighted_avg,
                            'average': simple_avg
                        }
                
                # 根据模式选择值
                if period_metrics:
                    time_series_data.append({
                        'date': report_date,
                        'duration': period_metrics.get('duration', {}).get(mode, None),
                        'leverage': period_metrics.get('leverage', {}).get(mode, None),
                        'equity_position': period_metrics.get('equity_position', {}).get(mode, None),
                        'derivative_position': period_metrics.get('derivative_position', {}).get(mode, None)
                    })
        
        conn.close()
        
        return jsonify({
            'success': True,
            'data': time_series_data,
            'category': category_name,
            'mode': mode,
            'current_date': current_date
        })
        
    except Exception as e:
        logger.error(f"获取时间序列数据失败: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500

@app.route('/api/time_series_multiple')
def get_time_series_multiple_data():
    """获取多个类别的时间序列数据"""
    try:
        # 获取请求参数
        category_names = request.args.getlist('categories')
        current_date = request.args.get('current_date')
        mode = request.args.get('mode', 'weighted')  # weighted 或 average
        
        if not category_names:
            return jsonify({'success': False, 'error': '请选择产品类别'}), 400
        
        if not current_date:
            return jsonify({'success': False, 'error': '请提供当前日期'}), 400
        
        conn = get_db_connection()
        
        # 获取所有选中类别的可用日期列表（取交集以确保一致性）
        date_sets = []
        for category_name in category_names:
            dates_query = """
            SELECT DISTINCT report_date 
            FROM product_operations_detail 
            WHERE parent_category = ?
            ORDER BY report_date DESC 
            LIMIT 12
            """
            
            dates_df = pd.read_sql_query(dates_query, conn, params=[category_name])
            if not dates_df.empty:
                date_sets.append(set(dates_df['report_date'].tolist()))
        
        if not date_sets:
            conn.close()
            return jsonify({'success': False, 'error': '未找到任何类别的数据'}), 404
        
        # 取所有类别的日期交集，确保数据一致性
        common_dates = set.intersection(*date_sets) if date_sets else set()
        date_list = sorted(list(common_dates))[:12]  # 取最近12个共同的日期
        
        if not date_list:
            conn.close()
            return jsonify({'success': False, 'error': '选择的类别没有共同的报告日期'}), 404
        
        time_series_data = []
        
        for report_date in date_list:
            # 查询所有选中类别在该日期的产品数据
            all_products_data = pd.DataFrame()
            
            for category_name in category_names:
                query = """
                SELECT 
                    product_code,
                    product_name,
                    aum_billion,
                    duration,
                    leverage,
                    equity_position,
                    derivative_position,
                    parent_category
                FROM product_operations_detail 
                WHERE parent_category = ? 
                  AND report_date = ?
                  AND aum_billion > 0
                ORDER BY product_code
                """
                
                category_data = pd.read_sql_query(query, conn, params=[category_name, report_date])
                if not category_data.empty:
                    all_products_data = pd.concat([all_products_data, category_data], ignore_index=True)
            
            if not all_products_data.empty:
                period_metrics = {}
                
                # 计算各指标的加权和平均值（跨所有选中类别的产品）
                for field in ['duration', 'leverage', 'equity_position', 'derivative_position']:
                    valid_data = all_products_data.dropna(subset=[field, 'aum_billion'])
                    
                    if len(valid_data) > 0:
                        # 加权平均（按AUM）
                        weighted_avg = (valid_data[field] * valid_data['aum_billion']).sum() / valid_data['aum_billion'].sum()
                        # 简单平均
                        simple_avg = valid_data[field].mean()
                        
                        period_metrics[field] = {
                            'weighted': weighted_avg,
                            'average': simple_avg
                        }
                
                # 根据模式选择值
                if period_metrics:
                    time_series_data.append({
                        'date': report_date,
                        'duration': period_metrics.get('duration', {}).get(mode, None),
                        'leverage': period_metrics.get('leverage', {}).get(mode, None),
                        'equity_position': period_metrics.get('equity_position', {}).get(mode, None),
                        'derivative_position': period_metrics.get('derivative_position', {}).get(mode, None),
                        'product_count': len(all_products_data),
                        'total_aum': all_products_data['aum_billion'].sum()
                    })
        
        conn.close()
        
        return jsonify({
            'success': True,
            'data': time_series_data,
            'categories': category_names,
            'mode': mode,
            'current_date': current_date
        })
        
    except Exception as e:
        logger.error(f"获取多类别时间序列数据失败: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500

if __name__ == '__main__':
    # 检查数据库文件是否存在
    if not os.path.exists(DB_PATH):
        print(f"❌ 数据库文件不存在: {DB_PATH}")
        print("请确保数据库文件路径正确")
        exit(1)
    
    print("🚀 启动产品指标分析网站...")
    print(f"📊 数据库: {DB_PATH}")
    print(f"🌐 访问地址: http://localhost:5001")
    
    app.run(debug=True, host='0.0.0.0', port=5001)