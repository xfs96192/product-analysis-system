# 部署指南

本文档提供了产品指标分析系统的详细部署和配置说明。

## 🛠️ 系统要求

### 最低配置
- **操作系统**: Windows 10/macOS 10.15/Ubuntu 18.04 或更高版本
- **Python版本**: Python 3.8 或更高版本
- **内存**: 4GB RAM
- **存储空间**: 2GB 可用磁盘空间
- **网络**: 本地网络访问

### 推荐配置
- **操作系统**: Windows 11/macOS 12/Ubuntu 20.04 或更高版本
- **Python版本**: Python 3.9-3.11
- **内存**: 8GB RAM 或更高
- **存储空间**: 10GB 可用磁盘空间
- **网络**: 高速网络连接

## 📦 依赖安装

### 1. Python环境准备
```bash
# 检查Python版本
python --version

# 创建虚拟环境（推荐）
python -m venv venv

# 激活虚拟环境
# Windows:
venv\Scripts\activate
# macOS/Linux:
source venv/bin/activate
```

### 2. 安装依赖包
```bash
# 进入项目目录
cd "/Users/fanshengxia/Desktop/周报V2/数据/数据库系统/产品指标分析网站"

# 安装所需依赖
pip install flask pandas numpy openpyxl sqlite3

# 或者使用requirements.txt（如果存在）
pip install -r requirements.txt
```

### 3. 验证安装
```bash
# 验证关键库是否正确安装
python -c "import flask; print(f'Flask {flask.__version__}')"
python -c "import pandas; print(f'Pandas {pandas.__version__}')"
python -c "import numpy; print(f'NumPy {numpy.__version__}')"
```

## 🗄️ 数据库配置

### 数据库文件位置
```
数据/
├── 数据库系统/
│   └── product_analysis.db    # SQLite数据库文件
```

### 数据库表结构
**product_operations_detail** 表结构:
```sql
CREATE TABLE product_operations_detail (
    product_code TEXT,           -- 产品代码
    product_name TEXT,           -- 产品名称
    product_category TEXT,       -- 产品类别
    report_date TEXT,           -- 报告日期 (YYYYMMDD格式)
    net_asset_value REAL,      -- 净资产规模
    portfolio_duration REAL,    -- 组合久期
    leverage_ratio REAL,        -- 杠杆倍数
    equity_position REAL,       -- 权益仓位
    derivative_position REAL,   -- 衍生品仓位
    is_mother_product INTEGER,  -- 是否母产品 (1:是, 0:否)
    -- 其他业务字段...
);
```

### 数据验证
```bash
# 检查数据库连接
python -c "
import sqlite3
conn = sqlite3.connect('../../product_analysis.db')
cursor = conn.cursor()
cursor.execute('SELECT COUNT(*) FROM product_operations_detail')
count = cursor.fetchone()[0]
print(f'数据库记录总数: {count}')
conn.close()
"
```

## 🚀 启动部署

### 1. 基本启动
```bash
# 进入项目目录
cd "/Users/fanshengxia/Desktop/周报V2/数据/数据库系统/产品指标分析网站"

# 启动Flask应用
python app.py
```

### 2. 高级启动选项
```bash
# 指定端口启动
export FLASK_PORT=5001
python app.py

# 开发模式启动（自动重载）
export FLASK_ENV=development
python app.py

# 生产模式启动
export FLASK_ENV=production
python app.py
```

### 3. 后台运行
```bash
# Linux/macOS后台运行
nohup python app.py > app.log 2>&1 &

# Windows后台运行
start /B python app.py > app.log 2>&1
```

## 🌐 网络配置

### 访问地址
- **本地访问**: http://localhost:5001
- **局域网访问**: http://[本机IP]:5001

### 防火墙配置
```bash
# Linux (Ubuntu/Debian)
sudo ufw allow 5001/tcp

# Windows防火墙
# 通过控制面板 -> 系统和安全 -> Windows Defender防火墙
# 添加入站规则，允许端口5001

# macOS
# 通过系统偏好设置 -> 安全性与隐私 -> 防火墙选项
```

### 反向代理配置（Nginx）
```nginx
server {
    listen 80;
    server_name your-domain.com;
    
    location / {
        proxy_pass http://localhost:5001;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
}
```

## 🔧 配置管理

### 环境变量
创建 `.env` 文件:
```bash
# Flask配置
FLASK_ENV=production
FLASK_PORT=5001
FLASK_DEBUG=False

# 数据库配置
DATABASE_PATH=../../product_analysis.db

# 应用配置
SECRET_KEY=your-secret-key-here
MAX_CONTENT_LENGTH=16777216  # 16MB
```

### 应用配置
修改 `app.py` 中的配置:
```python
# 生产环境配置
class ProductionConfig:
    SECRET_KEY = os.environ.get('SECRET_KEY') or 'production-secret-key'
    DEBUG = False
    TESTING = False
    DATABASE_PATH = os.environ.get('DATABASE_PATH') or '../../product_analysis.db'

# 开发环境配置
class DevelopmentConfig:
    SECRET_KEY = 'development-secret-key'
    DEBUG = True
    TESTING = False
    DATABASE_PATH = '../../product_analysis.db'
```

## 📊 性能优化

### 1. 数据库优化
```sql
-- 添加索引提高查询性能
CREATE INDEX idx_report_date ON product_operations_detail(report_date);
CREATE INDEX idx_product_category ON product_operations_detail(product_category);
CREATE INDEX idx_product_code ON product_operations_detail(product_code);
```

### 2. 缓存配置
```python
# 在app.py中添加缓存配置
from flask_caching import Cache

cache = Cache(app, config={
    'CACHE_TYPE': 'simple',
    'CACHE_DEFAULT_TIMEOUT': 300  # 5分钟缓存
})

# 在视图函数中使用缓存
@cache.memoize(timeout=300)
def get_analysis_data(current_date, compare_date, categories):
    # 数据查询逻辑
    pass
```

### 3. 静态资源优化
```bash
# 压缩JavaScript和CSS文件
npm install -g terser clean-css-cli

# 压缩JavaScript
terser static/js/app.js -o static/js/app.min.js -c -m

# 压缩CSS
cleancss -o static/css/style.min.css static/css/style.css
```

## 🔒 安全配置

### 1. 基本安全设置
```python
# 在app.py中添加安全头
from flask_talisman import Talisman

Talisman(app, force_https=False, content_security_policy={
    'default-src': "'self'",
    'script-src': "'self' 'unsafe-inline'",
    'style-src': "'self' 'unsafe-inline'"
})
```

### 2. 数据库安全
```python
# 使用参数化查询防止SQL注入
def get_products_by_category(category, report_date):
    query = """
    SELECT * FROM product_operations_detail 
    WHERE product_category = ? AND report_date = ?
    """
    return pd.read_sql_query(query, conn, params=[category, report_date])
```

### 3. 访问控制
```python
# 简单的IP白名单控制
ALLOWED_IPS = ['127.0.0.1', '192.168.1.0/24']

@app.before_request
def limit_remote_addr():
    client_ip = request.environ.get('HTTP_X_REAL_IP', request.remote_addr)
    if not any(ipaddress.ip_address(client_ip) in ipaddress.ip_network(ip, strict=False) 
               for ip in ALLOWED_IPS):
        abort(403)
```

## 📈 监控和日志

### 1. 日志配置
```python
import logging
from logging.handlers import RotatingFileHandler

# 配置日志
if not app.debug:
    file_handler = RotatingFileHandler('logs/app.log', maxBytes=10240, backupCount=10)
    file_handler.setFormatter(logging.Formatter(
        '%(asctime)s %(levelname)s: %(message)s [in %(pathname)s:%(lineno)d]'
    ))
    file_handler.setLevel(logging.INFO)
    app.logger.addHandler(file_handler)
    app.logger.setLevel(logging.INFO)
```

### 2. 健康检查端点
```python
@app.route('/health')
def health_check():
    try:
        # 检查数据库连接
        conn = sqlite3.connect(DATABASE_PATH)
        conn.execute('SELECT 1')
        conn.close()
        
        return jsonify({
            'status': 'healthy',
            'timestamp': datetime.now().isoformat(),
            'version': '2.0'
        })
    except Exception as e:
        return jsonify({
            'status': 'unhealthy',
            'error': str(e),
            'timestamp': datetime.now().isoformat()
        }), 500
```

### 3. 性能监控
```python
@app.before_request
def before_request():
    g.start_time = time.time()

@app.after_request
def after_request(response):
    diff = time.time() - g.start_time
    app.logger.info(f'{request.method} {request.url} - {response.status_code} - {diff:.3f}s')
    return response
```

## 🔄 备份和恢复

### 1. 数据备份
```bash
#!/bin/bash
# backup.sh

BACKUP_DIR="/path/to/backups"
DB_PATH="../../product_analysis.db"
DATE=$(date +%Y%m%d_%H%M%S)

# 创建备份目录
mkdir -p $BACKUP_DIR

# 备份数据库
cp $DB_PATH "$BACKUP_DIR/product_analysis_$DATE.db"

# 压缩备份文件
gzip "$BACKUP_DIR/product_analysis_$DATE.db"

# 删除7天前的备份
find $BACKUP_DIR -name "*.gz" -mtime +7 -delete

echo "备份完成: product_analysis_$DATE.db.gz"
```

### 2. 自动备份
```bash
# 添加到crontab
crontab -e

# 每天凌晨2点执行备份
0 2 * * * /path/to/backup.sh
```

### 3. 恢复数据
```bash
#!/bin/bash
# restore.sh

if [ $# -eq 0 ]; then
    echo "用法: $0 <备份文件路径>"
    exit 1
fi

BACKUP_FILE=$1
DB_PATH="../../product_analysis.db"

# 停止应用（如果在运行）
pkill -f "python app.py"

# 备份当前数据库
cp $DB_PATH "${DB_PATH}.backup.$(date +%Y%m%d_%H%M%S)"

# 恢复数据库
if [[ $BACKUP_FILE == *.gz ]]; then
    gunzip -c $BACKUP_FILE > $DB_PATH
else
    cp $BACKUP_FILE $DB_PATH
fi

echo "数据恢复完成，请重启应用"
```

## 🚨 故障排除

### 常见问题解决

#### 1. 端口占用
```bash
# 查找占用端口的进程
lsof -i :5001
netstat -tulpn | grep :5001

# 结束占用进程
kill -9 <PID>
```

#### 2. 数据库锁定
```bash
# 检查数据库锁定
sqlite3 ../../product_analysis.db ".timeout 3000"

# 强制解锁（谨慎使用）
fuser -k ../../product_analysis.db
```

#### 3. 内存不足
```bash
# 监控内存使用
free -h
top -p $(pgrep -f "python app.py")

# 重启应用释放内存
pkill -f "python app.py"
python app.py
```

#### 4. 权限问题
```bash
# 修复文件权限
chmod 755 app.py
chmod 644 ../../product_analysis.db
chown $USER:$USER ../../product_analysis.db
```

---

**部署支持**: 如遇到部署问题，请联系技术支持  
**更新时间**: 2025-08-21  
**文档版本**: v2.0