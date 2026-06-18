# Yaak RQ Generator Skill (code2yaak_rq)

## Overview
将指定接口（支持代码目录 + 接口列表）自动转换为 **Yaak** 的 `.rq` 请求文件。

## 主要触发方式（推荐）

```markdown
code2yaak_rq('源代码目录路径', 'yaak工作区输出目录'):
接口1描述
接口2描述
```

示例：
```markdown
code2yaak_rq('/project/src/main/java/com/example/controller', './yaak-workspace'):
POST /api/users
GET /api/users/{id}
PUT /api/orders
DELETE /api/products/{id}
```

## 其他触发关键词

- 生成 Yaak RQ
- 转成 Yaak 请求文件
- code2yaak_rq
- 接口转 Yaak

## 功能特性

### 输入：
source_code_dir：接口源代码目录（可选）
yaak_rq_dir：Yaak 工作区输出目录（必填）
接口列表（在后面列出，可多行）

### 输出：
在指定的 yaak_rq_dir 目录下生成完整的 Yaak workspace 结构
每个接口生成一个 .rq 文件

## Yaak RQ 文件规范（必须严格遵守）

- folderId: 固定为 null
- workspaceId：固定为yaak rq目录下的`.wk`文件的id字段值
- id 生成规则（必须使用以下逻辑）：

```python
import secrets
import string

ALPHABET = string.ascii_letters + string.digits
SAFE_CHARS = ''.join(c for c in ALPHABET if c not in '0O1Il')

def generate_yaak_id(length: int = 10) -> str:
    """Generate Yaak-compatible safe ID"""
    return ''.join(secrets.choice(SAFE_CHARS) for _ in range(length))
```

## 预期输出目录结构

```markdown
textyaak-workspace/
├── yaak.wk.xxx.yaml
├── yaak.rq.aB3cD9eF2g.yaml
├── yaak.rq.hJ7kL4mN8p.yaml
│   └── ...
```
