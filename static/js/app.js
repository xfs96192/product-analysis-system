/**
 * 产品指标分析系统 - 前端JavaScript
 * 负责页面交互、数据请求和可视化展示
 */

// 全局变量
let currentAnalysisData = null;
let aumChart = null;
let metricsChart = null;

// 页面加载完成后初始化
$(document).ready(function() {
    console.log('🚀 产品指标分析系统初始化...');
    
    // 初始化页面
    initializePage();
    
    // 绑定事件监听器
    bindEventListeners();
});

/**
 * 初始化页面
 */
function initializePage() {
    // 加载可用日期
    loadAvailableDates();
    
    // 加载产品类别
    loadCategories();
}

/**
 * 绑定事件监听器
 */
function bindEventListeners() {
    // 分析表单提交
    $('#analysisForm').on('submit', function(e) {
        e.preventDefault();
        performAnalysis();
    });
    
    // 全选/取消全选复选框
    $('#selectAll').on('change', function() {
        const isChecked = $(this).is(':checked');
        $('#categoriesContainer .category-checkbox').prop('checked', isChecked);
    });
    
    // 类别复选框变化
    $(document).on('change', '.category-checkbox', function() {
        updateSelectAllStatus();
    });
    
    // 当前日期变化时，更新数据时间戳
    $('#currentDate').on('change', function() {
        const selectedDate = $(this).val();
        if (selectedDate) {
            $('#dataTimestamp').text(selectedDate);
        }
    });
}

/**
 * 加载可用日期
 */
function loadAvailableDates() {
    console.log('📅 加载可用日期...');
    
    $.ajax({
        url: '/api/dates',
        method: 'GET',
        success: function(response) {
            if (response.success) {
                const currentSelect = $('#currentDate');
                const compareSelect = $('#compareDate');
                
                // 清空现有选项
                currentSelect.empty().append('<option value="">选择日期...</option>');
                compareSelect.empty().append('<option value="">选择对比日期（可选）...</option>');
                
                // 添加日期选项
                response.dates.forEach(date => {
                    const option = `<option value="${date}">${date}</option>`;
                    currentSelect.append(option);
                    compareSelect.append(option);
                });
                
                // 默认选择最新日期
                if (response.latest) {
                    currentSelect.val(response.latest);
                    $('#dataTimestamp').text(response.latest);
                }
                
                console.log(`✅ 成功加载 ${response.dates.length} 个日期`);
            } else {
                showError('加载日期失败: ' + response.error);
            }
        },
        error: function(xhr, status, error) {
            showError('加载日期时发生网络错误: ' + error);
        }
    });
}

/**
 * 加载产品类别
 */
function loadCategories() {
    console.log('📂 加载产品类别...');
    
    $.ajax({
        url: '/api/categories',
        method: 'GET',
        success: function(response) {
            if (response.success) {
                const container = $('#categoriesContainer');
                
                // 保留全选复选框，清空其他内容
                container.find('.category-checkbox').parent().remove();
                
                // 添加类别复选框
                response.categories.forEach(category => {
                    const checkboxHtml = `
                        <div class="form-check">
                            <input class="form-check-input category-checkbox" type="checkbox" 
                                   id="cat_${category}" value="${category}" checked>
                            <label class="form-check-label" for="cat_${category}">
                                ${category}
                            </label>
                        </div>
                    `;
                    container.append(checkboxHtml);
                });
                
                console.log(`✅ 成功加载 ${response.categories.length} 个产品类别`);
            } else {
                showError('加载产品类别失败: ' + response.error);
            }
        },
        error: function(xhr, status, error) {
            showError('加载产品类别时发生网络错误: ' + error);
        }
    });
}

/**
 * 更新全选复选框状态
 */
function updateSelectAllStatus() {
    const totalCheckboxes = $('.category-checkbox').length;
    const checkedCheckboxes = $('.category-checkbox:checked').length;
    
    const selectAllCheckbox = $('#selectAll');
    
    if (checkedCheckboxes === 0) {
        selectAllCheckbox.prop('checked', false);
        selectAllCheckbox.prop('indeterminate', false);
    } else if (checkedCheckboxes === totalCheckboxes) {
        selectAllCheckbox.prop('checked', true);
        selectAllCheckbox.prop('indeterminate', false);
    } else {
        selectAllCheckbox.prop('checked', false);
        selectAllCheckbox.prop('indeterminate', true);
    }
}

/**
 * 执行分析
 */
function performAnalysis() {
    console.log('🔍 开始执行分析...');
    
    // 获取表单数据
    const currentDate = $('#currentDate').val();
    const compareDate = $('#compareDate').val();
    const selectedCategories = $('.category-checkbox:checked').map(function() {
        return $(this).val();
    }).get();
    
    // 验证输入
    if (!currentDate) {
        showError('请选择当前报告日期');
        return;
    }
    
    if (selectedCategories.length === 0) {
        showError('请至少选择一个产品类别');
        return;
    }
    
    // 显示加载指示器
    showLoading(true);
    hideResults();
    
    // 构建请求参数
    const params = new URLSearchParams();
    params.append('current_date', currentDate);
    if (compareDate) {
        params.append('compare_date', compareDate);
    }
    selectedCategories.forEach(category => {
        params.append('categories', category);
    });
    
    // 发送分析请求
    $.ajax({
        url: '/api/analysis?' + params.toString(),
        method: 'GET',
        success: function(response) {
            showLoading(false);
            
            if (response.success) {
                console.log('✅ 分析完成');
                currentAnalysisData = {
                    categories: response.data.categories,
                    summary: response.data.summary,
                    current_date: response.current_date,
                    compare_date: response.compare_date
                };
                displayAnalysisResults(response.data, response.current_date, response.compare_date);
                showResults();
            } else {
                showError('分析失败: ' + response.error);
            }
        },
        error: function(xhr, status, error) {
            showLoading(false);
            showError('分析时发生网络错误: ' + error);
        }
    });
}

/**
 * 显示分析结果
 */
function displayAnalysisResults(data, currentDate, compareDate) {
    console.log('📊 显示分析结果...');
    
    // 显示汇总表格
    displaySummaryTable(data.categories, currentDate, compareDate);
    
    // 初始化时间序列功能
    initializeTimeSeries(data.categories, currentDate);
    
    // 更新可视化图表
    updateCharts(data);
    
    // 添加动画效果
    $('#resultsContainer').addClass('fade-in-up');
}

/**
 * 显示汇总表格
 */
function displaySummaryTable(categories, currentDate, compareDate) {
    console.log('📊 显示汇总表格...');
    
    if (!categories || categories.length === 0) {
        $('#summaryTableBody').html('<tr><td colspan="12" class="text-center text-muted">无数据</td></tr>');
        return;
    }
    
    // 显示/隐藏对比列
    if (compareDate) {
        $('#durationChangeHeader').show().text(`久期变化(较${compareDate})`);
        $('#leverageChangeHeader').show().text(`杠杆变化(较${compareDate})`);
        $('#equityChangeHeader').show().text(`权益变化(较${compareDate})`);
        $('#derivativeChangeHeader').show().text(`衍生品变化(较${compareDate})`);
    } else {
        $('.compare-col').hide();
    }
    
    // 添加切换按钮和导出按钮
    addTableControls(categories, currentDate, compareDate);
    
    // 显示表格数据
    renderSummaryTable(categories, compareDate, 'weighted');
}

/**
 * 添加表格控制按钮
 */
function addTableControls(categories, currentDate, compareDate) {
    const controlsHtml = `
        <div class="d-flex justify-content-between align-items-center mb-3">
            <div class="btn-group" role="group">
                <input type="radio" class="btn-check" name="summaryMode" id="weightedMode" value="weighted" checked>
                <label class="btn btn-outline-primary" for="weightedMode">
                    <i class="fas fa-balance-scale me-1"></i>加权结果
                </label>
                <input type="radio" class="btn-check" name="summaryMode" id="averageMode" value="average">
                <label class="btn btn-outline-primary" for="averageMode">
                    <i class="fas fa-calculator me-1"></i>平均结果
                </label>
            </div>
            <button type="button" class="btn btn-success" onclick="exportToExcel()">
                <i class="fas fa-file-excel me-1"></i>导出Excel
            </button>
        </div>
    `;
    
    // 将控制按钮插入到表格前面
    if ($('#tableControls').length === 0) {
        $(controlsHtml).insertBefore('#summaryTable').attr('id', 'tableControls');
        
        // 绑定切换事件
        $('input[name="summaryMode"]').on('change', function() {
            const mode = $(this).val();
            renderSummaryTable(currentAnalysisData.categories, 
                               currentAnalysisData.compare_date || null, mode);
        });
    }
}

/**
 * 渲染汇总表格
 */
function renderSummaryTable(categories, compareDate, mode = 'weighted') {
    let tableHtml = '';
    
    categories.forEach((category, index) => {
        const metrics = category.metrics || {};
        
        // 获取指标值（加权或平均）
        const getValue = (metricName) => {
            const metric = metrics[metricName];
            if (!metric) return '-';
            
            let value = mode === 'weighted' ? metric.weighted : metric.average;
            
            // 处理百分数显示
            if (metricName === '杠杆倍数') {
                // 杠杆倍数转换为百分数：1.05 -> 105.0%
                return (value * 100).toFixed(1);
            } else if (metricName === '权益仓位' || metricName === '衍生品仓位') {
                // 仓位数据已经是小数形式：0.132 -> 13.2%
                return (value * 100).toFixed(2);
            } else {
                return value;
            }
        };
        
        // 获取月度变化值
        const getMonthlyChange = (metricName) => {
            const metric = metrics[metricName];
            if (!metric || typeof metric.weighted !== 'number') return '-';
            
            let value = metric.weighted;
            let className = 'text-muted';
            let icon = '';
            
            if (value > 0) {
                className = 'text-success';
                icon = '<i class="fas fa-arrow-up me-1"></i>';
            } else if (value < 0) {
                className = 'text-danger';
                icon = '<i class="fas fa-arrow-down me-1"></i>';
            }
            
            // 处理不同指标的显示格式
            let displayValue = '';
            if (metricName.includes('权益')) {
                displayValue = (value * 100).toFixed(2) + '%';
            } else {
                displayValue = value.toFixed(2);
            }
            
            return `<span class="${className}">${icon}${displayValue}</span>`;
        };

        // 获取变化值
        const getChange = (metricName) => {
            const metric = metrics[metricName];
            if (!metric || !compareDate || metric.change_vs_compare === undefined) return '-';
            
            let change = metric.change_vs_compare;
            const changeClass = change > 0 ? 'change-positive' : change < 0 ? 'change-negative' : 'change-neutral';
            const changeSign = change > 0 ? '+' : '';
            
            // 处理百分数变化显示
            if (metricName === '杠杆倍数') {
                change = (change * 100);
                return `<span class="${changeClass}">${changeSign}${change.toFixed(1)}</span>`;
            } else if (metricName === '权益仓位' || metricName === '衍生品仓位') {
                change = (change * 100);
                return `<span class="${changeClass}">${changeSign}${change.toFixed(2)}</span>`;
            } else {
                return `<span class="${changeClass}">${changeSign}${change.toFixed(2)}</span>`;
            }
        };
        
        // 构建对比列内容
        let compareColumnsHtml = '';
        if (compareDate) {
            compareColumnsHtml = `
                <td class="text-center compare-col">${getChange('组合久期')}</td>
                <td class="text-center compare-col">${getChange('杠杆倍数')}</td>
                <td class="text-center compare-col">${getChange('权益仓位')}</td>
                <td class="text-center compare-col">${getChange('衍生品仓位')}</td>
            `;
        }
        
        tableHtml += `
            <tr data-category-index="${index}">
                <td>
                    <strong class="text-primary">${category.name}</strong>
                </td>
                <td class="text-center">${category.product_count}</td>
                <td class="text-center"><strong>${category.total_aum.toFixed(1)}</strong></td>
                <td class="text-center">${getValue('组合久期')}</td>
                <td class="text-center">${getValue('杠杆倍数')}</td>
                <td class="text-center">${getValue('权益仓位')}</td>
                <td class="text-center">${getValue('衍生品仓位')}</td>
                <td class="text-center monthly-change-col">${getMonthlyChange('久期变化(较上月)')}</td>
                <td class="text-center monthly-change-col">${getMonthlyChange('杠杆变化(较上月)')}</td>
                <td class="text-center monthly-change-col">${getMonthlyChange('权益变化(较上月)')}</td>
                ${compareColumnsHtml}
                <td class="text-center">
                    <button type="button" class="btn btn-sm btn-outline-primary" 
                            onclick="showProductDetails(${index})">
                        <i class="fas fa-eye me-1"></i>查看明细
                    </button>
                </td>
            </tr>
        `;
    });
    
    // 添加汇总行
    tableHtml += generateSummaryRow(categories, compareDate, mode);
    
    $('#summaryTableBody').html(tableHtml);
}

/**
 * 生成汇总行
 */
function generateSummaryRow(categories, compareDate, mode) {
    if (!categories || categories.length === 0) {
        return '';
    }
    
    // 直接使用后端返回的汇总数据
    const summaryData = currentAnalysisData?.summary;
    
    if (!summaryData) {
        return '';
    }
    
    // 获取汇总值显示
    const getSummaryValue = (metricName) => {
        const metric = summaryData.metrics[metricName];
        if (!metric) return '-';
        
        let value = mode === 'weighted' ? metric.weighted : (metric.average || metric.weighted);
        
        // 处理百分数显示
        if (metricName === '杠杆倍数') {
            return (value * 100).toFixed(1);
        } else if (metricName === '权益仓位' || metricName === '衍生品仓位') {
            return (value * 100).toFixed(2);
        } else {
            return value.toFixed(2);
        }
    };
    
    // 获取月度变化值显示
    const getSummaryChangeValue = (metricName) => {
        const metric = summaryData.metrics[metricName];
        if (!metric || typeof metric.weighted !== 'number') return '-';
        
        let value = metric.weighted;
        let className = 'text-muted';
        let icon = '';
        
        if (value > 0) {
            className = 'text-success';
            icon = '<i class="fas fa-arrow-up me-1"></i>';
        } else if (value < 0) {
            className = 'text-danger';
            icon = '<i class="fas fa-arrow-down me-1"></i>';
        }
        
        // 处理不同指标的显示格式
        let displayValue = '';
        if (metricName.includes('权益')) {
            displayValue = (value * 100).toFixed(2) + '%';
        } else {
            displayValue = value.toFixed(2);
        }
        
        return `<span class="${className}">${icon}${displayValue}</span>`;
    };
    
    // 计算对比变化值（如果有对比日期）
    const getSummaryCompareChange = (metricName) => {
        if (!compareDate) return '-';
        
        const metric = summaryData.metrics[metricName];
        if (!metric || typeof metric.change_vs_compare !== 'number') return '-';
        
        let value = metric.change_vs_compare;
        let className = 'text-muted';
        let icon = '';
        
        if (value > 0) {
            className = 'text-success';
            icon = '<i class="fas fa-arrow-up me-1"></i>';
        } else if (value < 0) {
            className = 'text-danger';
            icon = '<i class="fas fa-arrow-down me-1"></i>';
        }
        
        // 处理不同指标的显示格式
        let displayValue = '';
        if (metricName === '杠杆倍数') {
            displayValue = (value * 100).toFixed(1) + '%';
        } else if (metricName === '权益仓位' || metricName === '衍生品仓位') {
            displayValue = (value * 100).toFixed(2) + '%';
        } else {
            displayValue = value.toFixed(2);
        }
        
        return `<span class="${className}">${icon}${displayValue}</span>`;
    };
    
    // 构建对比列内容
    let compareColumnsHtml = '';
    if (compareDate) {
        compareColumnsHtml = `
            <td class="text-center compare-col">${getSummaryCompareChange('组合久期')}</td>
            <td class="text-center compare-col">${getSummaryCompareChange('杠杆倍数')}</td>
            <td class="text-center compare-col">${getSummaryCompareChange('权益仓位')}</td>
            <td class="text-center compare-col">${getSummaryCompareChange('衍生品仓位')}</td>
        `;
    }
    
    // 构建月度变化列内容（始终显示，不依赖对比日期）
    const monthlyChangeColumnsHtml = `
        <td class="text-center monthly-change-col">${getSummaryChangeValue('久期变化(较上月)')}</td>
        <td class="text-center monthly-change-col">${getSummaryChangeValue('杠杆变化(较上月)')}</td>
        <td class="text-center monthly-change-col">${getSummaryChangeValue('权益变化(较上月)')}</td>
    `;

    return `
        <tr class="table-warning summary-row" style="border-top: 3px solid #ffc107; font-weight: 600;">
            <td>
                <strong class="text-warning-emphasis">
                    <i class="fas fa-calculator me-2"></i>汇总合计
                </strong>
            </td>
            <td class="text-center"><strong>${summaryData.product_count}</strong></td>
            <td class="text-center"><strong>${summaryData.total_aum.toFixed(1)}</strong></td>
            <td class="text-center"><strong>${getSummaryValue('组合久期')}</strong></td>
            <td class="text-center"><strong>${getSummaryValue('杠杆倍数')}</strong></td>
            <td class="text-center"><strong>${getSummaryValue('权益仓位')}</strong></td>
            <td class="text-center"><strong>${getSummaryValue('衍生品仓位')}</strong></td>
            ${monthlyChangeColumnsHtml}
            ${compareColumnsHtml}
            <td class="text-center">
                <span class="text-muted">-</span>
            </td>
        </tr>
    `;
}

/**
 * 显示产品明细
 */
function showProductDetails(categoryIndex) {
    console.log('📋 显示产品明细...', categoryIndex);
    
    if (!currentAnalysisData || !currentAnalysisData.categories) {
        showError('无法获取产品明细数据');
        return;
    }
    
    const category = currentAnalysisData.categories[categoryIndex];
    if (!category) {
        showError('找不到指定类别的数据');
        return;
    }
    
    // 设置类别名称
    $('#detailCategoryName').text(category.name);
    
    // 构建产品明细表格
    let detailsHtml = '';
    
    if (category.products && category.products.length > 0) {
        category.products.forEach(product => {
            const getMetricValue = (metricName) => {
                const metric = product.metrics[metricName];
                if (!metric) return '-';
                
                // 处理百分数显示
                if (metricName === '杠杆倍数') {
                    // 杠杆倍数转换为百分数：1.05 -> 105.0%
                    return (metric.value * 100).toFixed(1) + '%';
                } else if (metricName === '权益仓位' || metricName === '衍生品仓位') {
                    // 仓位数据已经是小数形式：0.132 -> 13.2%
                    return (metric.value * 100).toFixed(2) + '%';
                } else {
                    return `${metric.value}${metric.unit}`;
                }
            };
            
            detailsHtml += `
                <tr>
                    <td><span class="product-code">${product.code}</span></td>
                    <td>${product.name}</td>
                    <td class="text-center">${product.aum.toFixed(1)}</td>
                    <td class="text-center">${product.manager || '-'}</td>
                    <td class="text-center">${getMetricValue('组合久期')}</td>
                    <td class="text-center">${getMetricValue('杠杆倍数')}</td>
                    <td class="text-center">${getMetricValue('权益仓位')}</td>
                    <td class="text-center">${getMetricValue('衍生品仓位')}</td>
                </tr>
            `;
        });
    } else {
        detailsHtml = '<tr><td colspan="8" class="text-center text-muted">该类别下无产品数据</td></tr>';
    }
    
    $('#productDetailsTableBody').html(detailsHtml);
    
    // 显示明细区域
    $('#productDetailsContainer').show();
    
    // 滚动到明细区域
    $('#productDetailsContainer')[0].scrollIntoView({ 
        behavior: 'smooth',
        block: 'start'
    });
}

/**
 * 隐藏产品明细
 */
function hideProductDetails() {
    $('#productDetailsContainer').hide();
}

/**
 * 导出Excel
 */
function exportToExcel() {
    console.log('📥 导出Excel...');
    
    if (!currentAnalysisData || !currentAnalysisData.categories) {
        showError('无数据可导出');
        return;
    }
    
    try {
        // 获取当前模式
        const mode = $('input[name="summaryMode"]:checked').val() || 'weighted';
        const modeText = mode === 'weighted' ? '加权' : '平均';
        const compareDate = currentAnalysisData.compare_date;
        
        // 构建Excel数据
        const excelData = [];
        
        // 添加标题行
        const headers = [
            '产品类别', '产品数量', '总规模(亿元)', 
            `组合久期(年)-${modeText}`, `杠杆倍数(%)-${modeText}`, 
            `权益仓位(%)-${modeText}`, `衍生品仓位(%)-${modeText}`,
            '久期变化(较上月)', '杠杆变化(较上月)', '权益变化(较上月)'
        ];
        
        if (compareDate) {
            headers.push(
                `久期变化(年)-较${compareDate}`, `杠杆变化(%)-较${compareDate}`,
                `权益变化(%)-较${compareDate}`, `衍生品变化(%)-较${compareDate}`
            );
        }
        
        excelData.push(headers);
        
        // 添加数据行
        currentAnalysisData.categories.forEach(category => {
            const metrics = category.metrics || {};
            
            const getValue = (metricName) => {
                const metric = metrics[metricName];
                if (!metric) return '';
                
                let value = mode === 'weighted' ? metric.weighted : metric.average;
                
                // 处理Excel中的百分数显示
                if (metricName === '杠杆倍数') {
                    return (value * 100).toFixed(1) + '%';
                } else if (metricName === '权益仓位' || metricName === '衍生品仓位') {
                    return (value * 100).toFixed(2) + '%';
                } else {
                    return value;
                }
            };
            
            const getChange = (metricName) => {
                const metric = metrics[metricName];
                if (!metric || !compareDate || metric.change_vs_compare === undefined) return '';
                
                let change = metric.change_vs_compare;
                const changeSign = change > 0 ? '+' : '';
                
                // 处理Excel中的百分数变化显示
                if (metricName === '杠杆倍数') {
                    change = (change * 100);
                    return `${changeSign}${change.toFixed(1)}%`;
                } else if (metricName === '权益仓位' || metricName === '衍生品仓位') {
                    change = (change * 100);
                    return `${changeSign}${change.toFixed(2)}%`;
                } else {
                    return `${changeSign}${change.toFixed(2)}年`;
                }
            };
            
            // 获取月度变化值
            const getMonthlyChangeValue = (metricName) => {
                const metric = metrics[metricName];
                if (!metric || typeof metric.weighted !== 'number') return '';
                
                let value = metric.weighted;
                const changeSign = value > 0 ? '+' : '';
                
                // 处理不同指标的显示格式
                if (metricName.includes('权益')) {
                    return `${changeSign}${(value * 100).toFixed(2)}%`;
                } else {
                    return `${changeSign}${value.toFixed(2)}`;
                }
            };

            const row = [
                category.name,
                category.product_count,
                category.total_aum.toFixed(1),
                getValue('组合久期'),
                getValue('杠杆倍数'),
                getValue('权益仓位'),
                getValue('衍生品仓位'),
                getMonthlyChangeValue('久期变化(较上月)'),
                getMonthlyChangeValue('杠杆变化(较上月)'),
                getMonthlyChangeValue('权益变化(较上月)')
            ];
            
            if (compareDate) {
                row.push(
                    getChange('组合久期'),
                    getChange('杠杆倍数'),
                    getChange('权益仓位'),
                    getChange('衍生品仓位')
                );
            }
            
            excelData.push(row);
        });
        
        // 添加汇总行到Excel数据
        const summaryData = generateSummaryDataForExcel(currentAnalysisData.categories, compareDate, mode);
        if (summaryData) {
            excelData.push(summaryData);
        }
        
        // 创建工作表
        const worksheet = XLSX.utils.aoa_to_sheet(excelData);
        
        // 设置列宽
        const colWidths = [
            {wch: 20}, // 产品类别
            {wch: 12}, // 产品数量
            {wch: 15}, // 总规模
            {wch: 15}, // 组合久期
            {wch: 15}, // 杠杆倍数
            {wch: 15}, // 权益仓位
            {wch: 15}  // 衍生品仓位
        ];
        
        // 如果有对比列，添加对应宽度
        if (compareDate) {
            colWidths.push({wch: 15}, {wch: 15}, {wch: 15}, {wch: 15}); // 变化列
        }
        
        worksheet['!cols'] = colWidths;
        
        // 设置标题行样式（如果支持的话）
        const headerRange = XLSX.utils.decode_range(worksheet['!ref']);
        for (let col = headerRange.s.c; col <= headerRange.e.c; col++) {
            const cellAddress = XLSX.utils.encode_cell({r: 0, c: col});
            if (!worksheet[cellAddress]) continue;
            worksheet[cellAddress].s = {
                font: { bold: true, sz: 12 },
                fill: { fgColor: { rgb: "366092" } },
                alignment: { horizontal: "center", vertical: "center" }
            };
        }
        
        // 创建工作簿
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, `产品指标汇总-${modeText}`);
        
        // 生成文件名
        const currentDate = currentAnalysisData.current_date || new Date().toISOString().split('T')[0];
        const filename = `产品指标分析-${modeText}结果-${currentDate}.xlsx`;
        
        // 下载文件
        XLSX.writeFile(workbook, filename);
        
        showSuccess('Excel文件导出成功');
        
    } catch (error) {
        console.error('Excel导出失败:', error);
        showError('Excel导出失败: ' + error.message);
    }
}

/**
 * 为Excel导出生成汇总数据
 */
function generateSummaryDataForExcel(categories, compareDate, mode) {
    if (!categories || categories.length === 0) {
        return null;
    }
    
    // 直接使用后端返回的汇总数据
    const summaryData = currentAnalysisData?.summary;
    
    if (!summaryData) {
        return null;
    }
    
    // 获取汇总值显示（Excel格式）
    const getSummaryValue = (metricName) => {
        const metric = summaryData.metrics[metricName];
        if (!metric) return '';
        
        let value = mode === 'weighted' ? metric.weighted : (metric.average || metric.weighted);
        
        // 处理百分数显示
        if (metricName === '杠杆倍数') {
            return (value * 100).toFixed(1) + '%';
        } else if (metricName === '权益仓位' || metricName === '衍生品仓位') {
            return (value * 100).toFixed(2) + '%';
        } else {
            return value.toFixed(2);
        }
    };
    
    // 获取月度变化值显示（Excel格式）
    const getSummaryChangeValue = (metricName) => {
        const metric = summaryData.metrics[metricName];
        if (!metric || typeof metric.weighted !== 'number') return '';
        
        let value = metric.weighted;
        const changeSign = value > 0 ? '+' : '';
        
        // 处理不同指标的显示格式
        if (metricName.includes('权益')) {
            return `${changeSign}${(value * 100).toFixed(2)}%`;
        } else {
            return `${changeSign}${value.toFixed(2)}`;
        }
    };
    
    // 构建汇总行数据
    const row = [
        '汇总合计',
        summaryData.product_count,
        summaryData.total_aum.toFixed(1),
        getSummaryValue('组合久期'),
        getSummaryValue('杠杆倍数'),
        getSummaryValue('权益仓位'),
        getSummaryValue('衍生品仓位'),
        getSummaryChangeValue('久期变化(较上月)'),
        getSummaryChangeValue('杠杆变化(较上月)'),
        getSummaryChangeValue('权益变化(较上月)')
    ];
    
    // 如果有对比日期，添加对比变化列
    if (compareDate) {
        const getCompareChange = (metricName) => {
            const metric = summaryData.metrics[metricName];
            if (!metric || metric.change_vs_compare === undefined) return '';
            
            let change = metric.change_vs_compare;
            const changeSign = change > 0 ? '+' : '';
            
            if (metricName === '杠杆倍数') {
                change = (change * 100);
                return `${changeSign}${change.toFixed(1)}%`;
            } else if (metricName === '权益仓位' || metricName === '衍生品仓位') {
                change = (change * 100);
                return `${changeSign}${change.toFixed(2)}%`;
            } else {
                return `${changeSign}${change.toFixed(2)}年`;
            }
        };
        
        row.push(
            getCompareChange('组合久期'),
            getCompareChange('杠杆倍数'),
            getCompareChange('权益仓位'),
            getCompareChange('衍生品仓位')
        );
    }
    
    return row;
}

// 删除了旧的displayCategories函数，现在使用表格形式显示

/**
 * 更新可视化图表
 */
function updateCharts(data) {
    console.log('📈 更新可视化图表...');
    
    // 更新规模分布饼图
    updateAumChart(data.categories);
    
    // 更新关键指标对比图
    updateMetricsChart(data.categories);
}

/**
 * 更新规模分布图表
 */
function updateAumChart(categories) {
    const ctx = document.getElementById('aumChart').getContext('2d');
    
    // 销毁现有图表
    if (aumChart) {
        aumChart.destroy();
    }
    
    const labels = categories.map(cat => cat.name);
    const data = categories.map(cat => cat.total_aum);
    const colors = [
        '#366092', '#4F81BD', '#28a745', '#17a2b8', '#ffc107', 
        '#dc3545', '#6c757d', '#fd7e14', '#6f42c1', '#20c997'
    ];
    
    aumChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels,
            datasets: [{
                data: data,
                backgroundColor: colors.slice(0, data.length),
                borderWidth: 2,
                borderColor: '#fff'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        padding: 20,
                        usePointStyle: true
                    }
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            const value = context.parsed;
                            const total = context.dataset.data.reduce((a, b) => a + b, 0);
                            const percentage = ((value / total) * 100).toFixed(1);
                            return `${context.label}: ${value.toFixed(1)}亿元 (${percentage}%)`;
                        }
                    }
                }
            }
        }
    });
}

/**
 * 更新关键指标对比图表
 */
function updateMetricsChart(categories) {
    const ctx = document.getElementById('metricsChart').getContext('2d');
    
    // 销毁现有图表
    if (metricsChart) {
        metricsChart.destroy();
    }
    
    const labels = categories.map(cat => cat.name);
    
    // 准备数据集
    const datasets = [];
    const metrics = ['组合久期', '杠杆倍数', '权益仓位'];
    const colors = ['#366092', '#28a745', '#ffc107'];
    
    metrics.forEach((metricName, index) => {
        const data = categories.map(cat => {
            if (cat.metrics[metricName]) {
                return cat.metrics[metricName].weighted;
            }
            return null;
        });
        
        datasets.push({
            label: metricName,
            data: data,
            backgroundColor: colors[index],
            borderColor: colors[index],
            borderWidth: 2,
            fill: false
        });
    });
    
    metricsChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: datasets
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: {
                    beginAtZero: true,
                    grid: {
                        color: 'rgba(0,0,0,0.1)'
                    }
                },
                x: {
                    grid: {
                        color: 'rgba(0,0,0,0.1)'
                    }
                }
            },
            plugins: {
                legend: {
                    position: 'top',
                    labels: {
                        padding: 20,
                        usePointStyle: true
                    }
                },
                tooltip: {
                    mode: 'index',
                    intersect: false
                }
            },
            interaction: {
                mode: 'nearest',
                axis: 'x',
                intersect: false
            }
        }
    });
}

/**
 * 显示/隐藏加载指示器
 */
function showLoading(show) {
    if (show) {
        $('#loadingIndicator').show();
    } else {
        $('#loadingIndicator').hide();
    }
}

/**
 * 显示/隐藏结果区域
 */
function showResults() {
    $('#resultsContainer').show();
}

function hideResults() {
    $('#resultsContainer').hide();
}

/**
 * 显示错误消息
 */
function showError(message) {
    console.error('❌ 错误:', message);
    
    // 创建错误提示
    const alertHtml = `
        <div class="alert alert-danger alert-dismissible fade show" role="alert">
            <i class="fas fa-exclamation-triangle me-2"></i>
            ${message}
            <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
        </div>
    `;
    
    // 在页面顶部显示错误
    $('body').prepend(alertHtml);
    
    // 3秒后自动隐藏
    setTimeout(function() {
        $('.alert').alert('close');
    }, 5000);
}

/**
 * 显示成功消息
 */
function showSuccess(message) {
    console.log('✅ 成功:', message);
    
    const alertHtml = `
        <div class="alert alert-success alert-dismissible fade show" role="alert">
            <i class="fas fa-check-circle me-2"></i>
            ${message}
            <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
        </div>
    `;
    
    $('body').prepend(alertHtml);
    
    setTimeout(function() {
        $('.alert').alert('close');
    }, 3000);
}

/**
 * 初始化时间序列功能
 */
function initializeTimeSeries(categories, currentDate) {
    console.log('📈 初始化时间序列功能...');
    
    // 显示时间序列控制面板
    $('#timeSeriesControls').show();
    
    // 填充产品类别复选框
    const categoriesContainer = $('#timeSeriesCategoriesContainer');
    
    // 清空现有的类别复选框，但保留全选复选框和分隔线
    categoriesContainer.find('.time-series-category-checkbox').closest('.form-check').remove();
    
    // 添加各个类别的复选框
    categories.forEach((category, index) => {
        const checkboxHtml = `
            <div class="form-check form-check-sm mb-1">
                <input class="form-check-input time-series-category-checkbox" type="checkbox" 
                       id="timeSeriesCategory_${index}" value="${category.name}">
                <label class="form-check-label small" for="timeSeriesCategory_${index}">
                    ${category.name}
                </label>
            </div>
        `;
        categoriesContainer.append(checkboxHtml);
    });
    
    // 绑定全选功能
    $('#timeSeriesSelectAll').off('change').on('change', function() {
        const isChecked = $(this).is(':checked');
        $('.time-series-category-checkbox').prop('checked', isChecked);
        loadTimeSeriesDataMultiple(currentDate);
    });
    
    // 绑定单个类别复选框事件
    $('.time-series-category-checkbox').off('change').on('change', function() {
        const totalCheckboxes = $('.time-series-category-checkbox').length;
        const checkedCheckboxes = $('.time-series-category-checkbox:checked').length;
        
        // 更新全选状态
        if (checkedCheckboxes === 0) {
            $('#timeSeriesSelectAll').prop('indeterminate', false).prop('checked', false);
        } else if (checkedCheckboxes === totalCheckboxes) {
            $('#timeSeriesSelectAll').prop('indeterminate', false).prop('checked', true);
        } else {
            $('#timeSeriesSelectAll').prop('indeterminate', true);
        }
        
        // 加载数据
        loadTimeSeriesDataMultiple(currentDate);
    });
    
    // 绑定计算模式切换事件
    $('input[name="timeSeriesMode"]').off('change').on('change', function() {
        loadTimeSeriesDataMultiple(currentDate);
    });
    
    // 显示空状态
    showEmptyTimeSeriesTable();
}

/**
 * 显示空的时间序列表格
 */
function showEmptyTimeSeriesTable() {
    const emptyHtml = `
        <tr class="no-data-row">
            <td colspan="5" class="text-center text-muted py-4">
                <i class="fas fa-info-circle me-2"></i>
                请选择产品类别查看时间序列数据
            </td>
        </tr>
    `;
    $('#timeSeriesTableBody').html(emptyHtml);
    $('#timeSeriesTitle').text('');
}

/**
 * 加载时间序列数据
 */
function loadTimeSeriesData(categoryName, currentDate) {
    console.log('📈 加载时间序列数据...', categoryName);
    
    // 显示加载状态
    $('#timeSeriesTableBody').html(`
        <tr>
            <td colspan="5" class="text-center py-4">
                <div class="spinner-border spinner-border-sm text-info me-2"></div>
                正在加载时间序列数据...
            </td>
        </tr>
    `);
    
    // 获取计算模式
    const mode = $('input[name="timeSeriesMode"]:checked').val() || 'weighted';
    
    // 构建请求参数
    const params = new URLSearchParams();
    params.append('category', categoryName);
    params.append('current_date', currentDate);
    params.append('mode', mode);
    
    // 发送API请求
    $.ajax({
        url: '/api/time_series?' + params.toString(),
        method: 'GET',
        success: function(response) {
            if (response.success) {
                displayTimeSeriesData(response.data, currentDate, mode);
            } else {
                showTimeSeriesError(response.error || '获取时间序列数据失败');
            }
        },
        error: function(xhr, status, error) {
            showTimeSeriesError('网络错误: ' + error);
        }
    });
}

/**
 * 加载多个类别的时间序列数据
 */
function loadTimeSeriesDataMultiple(currentDate) {
    console.log('📈 加载多类别时间序列数据...');
    
    // 获取选中的类别
    const selectedCategories = [];
    $('.time-series-category-checkbox:checked').each(function() {
        selectedCategories.push($(this).val());
    });
    
    if (selectedCategories.length === 0) {
        showEmptyTimeSeriesTable();
        return;
    }
    
    // 显示加载状态
    $('#timeSeriesTableBody').html(`
        <tr>
            <td colspan="5" class="text-center py-4">
                <div class="spinner-border spinner-border-sm text-info me-2"></div>
                正在加载时间序列数据...
            </td>
        </tr>
    `);
    
    // 获取计算模式
    const mode = $('input[name="timeSeriesMode"]:checked').val() || 'weighted';
    
    // 构建请求参数
    const params = new URLSearchParams();
    selectedCategories.forEach(category => {
        params.append('categories', category);
    });
    params.append('current_date', currentDate);
    params.append('mode', mode);
    
    // 发送API请求
    $.ajax({
        url: '/api/time_series_multiple?' + params.toString(),
        method: 'GET',
        success: function(response) {
            if (response.success) {
                displayTimeSeriesDataMultiple(response.data, currentDate, mode, selectedCategories);
            } else {
                showTimeSeriesError(response.error || '获取时间序列数据失败');
            }
        },
        error: function(xhr, status, error) {
            console.error('时间序列数据请求失败:', error);
            showTimeSeriesError('网络请求失败，请稍后重试');
        }
    });
}

/**
 * 显示时间序列数据
 */
function displayTimeSeriesData(timeSeriesData, currentDate, mode) {
    console.log('📊 显示时间序列数据...');
    
    if (!timeSeriesData || timeSeriesData.length === 0) {
        showEmptyTimeSeriesTable();
        return;
    }
    
    let tableHtml = '';
    
    timeSeriesData.forEach(period => {
        const isCurrentPeriod = period.date === currentDate;
        const rowClass = isCurrentPeriod ? 'current-period' : '';
        
        // 格式化指标值
        const formatMetricValue = (metricName, value) => {
            if (value === null || value === undefined) return '-';
            
            if (metricName === '杠杆倍数') {
                return (value * 100).toFixed(1);
            } else if (metricName === '权益仓位' || metricName === '衍生品仓位') {
                return (value * 100).toFixed(2);
            } else {
                return value.toFixed(2);
            }
        };
        
        tableHtml += `
            <tr class="${rowClass}" data-date="${period.date}">
                <td>
                    <strong class="${isCurrentPeriod ? 'text-warning-emphasis' : 'text-primary'}">
                        ${period.date}
                        ${isCurrentPeriod ? '<i class="fas fa-star ms-1" title="当前期间"></i>' : ''}
                    </strong>
                </td>
                <td class="text-center">${formatMetricValue('组合久期', period.duration)}</td>
                <td class="text-center">${formatMetricValue('杠杆倍数', period.leverage)}</td>
                <td class="text-center">${formatMetricValue('权益仓位', period.equity_position)}</td>
                <td class="text-center">${formatMetricValue('衍生品仓位', period.derivative_position)}</td>
            </tr>
        `;
    });
    
    $('#timeSeriesTableBody').html(tableHtml);
    
    // 添加动画效果
    $('#timeSeriesTable tbody tr').addClass('fade-in-up');
}

/**
 * 显示多类别时间序列数据
 */
function displayTimeSeriesDataMultiple(timeSeriesData, currentDate, mode, selectedCategories) {
    console.log('📊 显示多类别时间序列数据...');
    
    if (!timeSeriesData || timeSeriesData.length === 0) {
        showTimeSeriesError('没有找到时间序列数据');
        return;
    }
    
    // 更新标题显示
    const modeText = mode === 'weighted' ? '加权' : '平均';
    let titleText = '';
    if (selectedCategories.length === 1) {
        titleText = `(${selectedCategories[0]} - ${modeText}模式)`;
    } else {
        titleText = `(${selectedCategories.length}个类别合并 - ${modeText}模式)`;
    }
    $('#timeSeriesTitle').text(titleText);
    
    let tableHtml = '';
    
    // 为每个时间点生成表格行
    timeSeriesData.forEach(dataPoint => {
        const isCurrentPeriod = dataPoint.date === currentDate;
        const rowClass = isCurrentPeriod ? 'current-period' : '';
        
        // 格式化数值显示
        const formatValue = (value, type) => {
            if (value === null || value === undefined) return '-';
            
            switch(type) {
                case 'duration':
                    return value.toFixed(2);
                case 'leverage':
                    return (value * 100).toFixed(1) + '%';
                case 'position':
                    return (value * 100).toFixed(2) + '%';
                default:
                    return value.toFixed(2);
            }
        };
        
        // 添加当前期间标识
        const periodDisplay = isCurrentPeriod ? 
            `${dataPoint.date} <span class="badge bg-warning text-dark ms-1">当前</span>` : 
            dataPoint.date;
        
        tableHtml += `
            <tr class="${rowClass}">
                <td class="text-start">${periodDisplay}</td>
                <td class="text-center">${formatValue(dataPoint.duration, 'duration')}</td>
                <td class="text-center">${formatValue(dataPoint.leverage, 'leverage')}</td>
                <td class="text-center">${formatValue(dataPoint.equity_position, 'position')}</td>
                <td class="text-center">${formatValue(dataPoint.derivative_position, 'position')}</td>
            </tr>
        `;
    });
    
    // 更新表格内容
    $('#timeSeriesTableBody').html(tableHtml);
    
    // 更新全局变量用于Excel导出
    currentTimeSeriesData = {
        data: timeSeriesData,
        selectedCategories: selectedCategories,
        mode: mode,
        currentDate: currentDate
    };
    
    console.log('✅ 多类别时间序列数据显示完成');
}

/**
 * 显示时间序列错误信息
 */
function showTimeSeriesError(errorMessage) {
    const errorHtml = `
        <tr>
            <td colspan="5" class="text-center text-danger py-4">
                <i class="fas fa-exclamation-triangle me-2"></i>
                ${errorMessage}
            </td>
        </tr>
    `;
    $('#timeSeriesTableBody').html(errorHtml);
}

/**
 * 导出时间序列Excel
 */
function exportTimeSeriesExcel() {
    console.log('📥 导出时间序列Excel...');
    
    // 获取选中的类别
    const selectedCategories = [];
    $('.time-series-category-checkbox:checked').each(function() {
        selectedCategories.push($(this).val());
    });
    
    if (selectedCategories.length === 0) {
        showError('请先选择产品类别');
        return;
    }
    
    // 检查是否有数据
    const tableRows = $('#timeSeriesTableBody tr:not(.no-data-row)');
    if (tableRows.length === 0) {
        showError('无时间序列数据可导出');
        return;
    }
    
    try {
        const mode = $('input[name="timeSeriesMode"]:checked').val() || 'weighted';
        const modeText = mode === 'weighted' ? '加权' : '平均';
        
        // 构建Excel数据
        const excelData = [];
        
        // 添加标题行
        excelData.push([
            '报告期间', 
            `组合久期(年)-${modeText}`, 
            `杠杆倍数(%)-${modeText}`, 
            `权益仓位(%)-${modeText}`, 
            `衍生品仓位(%)-${modeText}`
        ]);
        
        // 添加数据行
        tableRows.each(function() {
            const cells = $(this).find('td');
            const row = [
                $(cells[0]).text().replace(/\s*★\s*/, '').trim(), // 移除星号
                $(cells[1]).text().trim(),
                $(cells[2]).text().trim() + '%',
                $(cells[3]).text().trim() + '%',
                $(cells[4]).text().trim() + '%'
            ];
            excelData.push(row);
        });
        
        // 创建工作表
        const worksheet = XLSX.utils.aoa_to_sheet(excelData);
        
        // 设置列宽
        const colWidths = [
            {wch: 15}, // 报告期间
            {wch: 18}, // 组合久期
            {wch: 18}, // 杠杆倍数
            {wch: 18}, // 权益仓位
            {wch: 20}  // 衍生品仓位
        ];
        worksheet['!cols'] = colWidths;
        
        // 设置标题行样式
        const headerRange = XLSX.utils.decode_range(worksheet['!ref']);
        for (let col = headerRange.s.c; col <= headerRange.e.c; col++) {
            const cellAddress = XLSX.utils.encode_cell({r: 0, c: col});
            if (!worksheet[cellAddress]) continue;
            worksheet[cellAddress].s = {
                font: { bold: true, sz: 12 },
                fill: { fgColor: { rgb: "0891b2" } },
                alignment: { horizontal: "center", vertical: "center" }
            };
        }
        
        // 创建工作簿
        const workbook = XLSX.utils.book_new();
        const sheetName = selectedCategories.length === 1 ? 
            `时间序列-${selectedCategories[0]}` : 
            `时间序列-多类别(${selectedCategories.length}个)`;
        XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
        
        // 生成文件名
        const categoryText = selectedCategories.length === 1 ? 
            selectedCategories[0] : 
            `多类别(${selectedCategories.length}个)`;
        const filename = `${categoryText}-时间序列分析-${modeText}结果-${new Date().toISOString().split('T')[0]}.xlsx`;
        
        // 下载文件
        XLSX.writeFile(workbook, filename);
        
        showSuccess('时间序列Excel导出成功');
        
    } catch (error) {
        console.error('时间序列Excel导出失败:', error);
        showError('Excel导出失败: ' + error.message);
    }
}

// 工具函数
function formatNumber(num, decimals = 2) {
    if (num === null || num === undefined) return '-';
    return Number(num).toFixed(decimals);
}

function formatPercentage(num, decimals = 2) {
    if (num === null || num === undefined) return '-';
    return Number(num).toFixed(decimals) + '%';
}