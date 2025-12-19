# 🚀 Excel工具集 - 剩余工具开发任务清单

> 商业级开发标准 | 深度需求挖掘 | 完整实现指南

**更新时间：** 2024年12月17日  
**当前进度：** 15/18 工具已完成（83%）  
**待开发：** 3个工具（17%）

---

## 📋 任务总览

| 优先级 | 工具名称 | 难度 | 预计时间 | 市场需求 | 状态 |
|--------|---------|------|---------|---------|------|
| ⭐⭐⭐⭐⭐ | 数据关联工具 (VLOOKUP) | ⭐⭐⭐ | 2-3天 | 🔥🔥🔥🔥🔥 | ✅ 已完成 |
| ⭐⭐⭐⭐⭐ | 列操作工具 | ⭐⭐ | 1-2天 | 🔥🔥🔥🔥 | ✅ 已完成 |
| ⭐⭐⭐⭐ | 模板填充工具 | ⭐⭐⭐ | 2-3天 | 🔥🔥🔥 | ✅ 已完成 |
| ⭐⭐⭐⭐ | 数据验证工具 | ⭐⭐⭐ | 2-3天 | 🔥🔥🔥 | ✅ 已完成 |
| ⭐⭐⭐ | 二维码生成器 | ⭐⭐⭐ | 2天 | 🔥🔥🔥 | ✅ 已完成 |
| ⭐⭐⭐ | 数据统计工具 | ⭐⭐⭐⭐ | 3-4天 | 🔥🔥🔥 | 待开发 |
| ⭐⭐ | 数据生成器 | ⭐⭐ | 1-2天 | 🔥🔥 | ✅ 已完成 |
| ⭐⭐ | 公式计算器 | ⭐⭐⭐ | 2天 | 🔥🔥 | ✅ 已完成 |
| ⭐ | Excel美化工具 | ⭐⭐⭐⭐ | 3-4天 | 🔥🔥 | 待开发 |
| ⭐ | 密码移除工具 | ⭐⭐⭐ | 1-2天 | 🔥🔥 | 待开发 |

---

## 🔥 优先级1: 核心工具（强烈推荐）

---

## 1️⃣ 数据关联工具 (VLOOKUP)

**路由：** `/tools/vlookup`  
**优先级：** ⭐⭐⭐⭐⭐ 极高  
**预计时间：** 2-3天  
**市场需求：** 🔥🔥🔥🔥🔥 极高

### 📝 功能需求

#### 核心功能
1. **双文件上传**
   - 主表（Left Table）上传
   - 查找表（Right Table）上传
   - 支持多Sheet选择
   - 文件信息预览（行数、列数、Sheet数）

2. **匹配配置**
   - 主表关键列选择（下拉）
   - 查找表关键列选择（下拉）
   - 多条件匹配（支持2-3个关键列组合）
   - 匹配方式选择：
     - 精确匹配
     - 模糊匹配（相似度阈值）
     - 忽略大小写
     - 忽略空格

3. **连接类型**
   - **Left Join（左连接）** - 保留主表所有行，匹配查找表
   - **Right Join（右连接）** - 保留查找表所有行
   - **Inner Join（内连接）** - 只保留匹配的行
   - **Outer Join（外连接）** - 保留所有行
   - 每种类型提供图示说明

4. **列选择**
   - 主表列：全选/单选
   - 查找表列：多选需要关联的列
   - 列顺序调整（拖拽）
   - 列重命名（避免冲突）

5. **匹配失败处理**
   - 填充默认值（用户自定义）
   - 标记为"未匹配"
   - 保留空白
   - 导出未匹配数据（单独文件）

#### 高级功能
6. **多条件匹配**
   - 支持最多3个关键列
   - AND逻辑组合
   - 优先级设置

7. **数据预处理**
   - 自动去除空格
   - 自动转换大小写
   - 数据类型统一

8. **结果输出**
   - 关联后的完整数据（Excel）
   - 未匹配数据（Excel）
   - 匹配统计报告（Excel）
   - 全部打包ZIP下载

### 🎨 UI/UX设计要求

#### 布局结构
```
┌─────────────────────────────────────────┐
│  [主表上传区]    │   [查找表上传区]      │
│  - 文件名         │   - 文件名            │
│  - 行数×列数      │   - 行数×列数         │
└─────────────────────────────────────────┘
┌─────────────────────────────────────────┐
│  匹配配置                                │
│  - 连接类型（图示）                      │
│  - 关键列选择                            │
│  - 匹配选项                              │
└─────────────────────────────────────────┘
┌─────────────────────────────────────────┐
│  列选择与顺序（拖拽）                    │
└─────────────────────────────────────────┘
┌─────────────────────────────────────────┐
│  [开始关联] 按钮                         │
└─────────────────────────────────────────┘
┌─────────────────────────────────────────┐
│  关联结果统计（卡片）                    │
└─────────────────────────────────────────┘
```

#### 交互细节
- 连接类型用图示（Venn图）辅助理解
- 关键列选择高亮显示
- 实时预览匹配行数
- 进度条显示关联进度
- 匹配结果可视化（成功/失败比例）

### 💻 技术实现细节

#### 类型定义 (`types.ts`)
```typescript
export type JoinType = 'left' | 'right' | 'inner' | 'outer'
export type MatchMode = 'exact' | 'fuzzy'

export interface JoinConfig {
  joinType: JoinType
  matchMode: MatchMode
  mainKeyColumns: string[]      // 主表关键列
  lookupKeyColumns: string[]    // 查找表关键列
  mainColumns: string[]         // 主表选中列
  lookupColumns: string[]       // 查找表选中列
  ignoreCase: boolean
  trimSpaces: boolean
  similarityThreshold: number   // 模糊匹配阈值
  unmatchedValue: string        // 未匹配填充值
  exportUnmatched: boolean
}

export interface JoinResult {
  totalRows: number
  matchedRows: number
  unmatchedRows: number
  matchRate: number
  timeElapsed: number
  resultData: any[][]
  unmatchedData: any[][]
}
```

#### 核心算法
```typescript
// 构建查找表索引（提升性能）
const buildLookupIndex = (data: any[][], keyColumns: number[]) => {
  const index = new Map<string, any[]>()
  data.forEach(row => {
    const key = keyColumns.map(col => row[col]).join('|')
    if (!index.has(key)) {
      index.set(key, [])
    }
    index.get(key)!.push(row)
  })
  return index
}

// 执行关联
const performJoin = (mainData, lookupData, config) => {
  const lookupIndex = buildLookupIndex(lookupData, config.lookupKeyColumns)
  const result = []
  const unmatched = []
  
  mainData.forEach(mainRow => {
    const key = config.mainKeyColumns.map(col => mainRow[col]).join('|')
    const matches = lookupIndex.get(key)
    
    if (matches && matches.length > 0) {
      // 匹配成功：合并数据
      matches.forEach(lookupRow => {
        const mergedRow = [...mainRow, ...lookupRow]
        result.push(mergedRow)
      })
    } else {
      // 匹配失败：根据连接类型处理
      if (config.joinType === 'left' || config.joinType === 'outer') {
        const mergedRow = [...mainRow, ...new Array(lookupData[0].length).fill(config.unmatchedValue)]
        result.push(mergedRow)
      }
      unmatched.push(mainRow)
    }
  })
  
  return { result, unmatched }
}
```

### 🔍 边界情况处理

1. **大数据量处理**
   - 显示警告（>10万行）
   - 分批处理
   - 进度实时更新

2. **一对多匹配**
   - 主表1行 → 查找表多行
   - 结果行数膨胀提醒
   - 预估结果行数

3. **列名冲突**
   - 自动重命名（添加后缀）
   - 用户手动重命名

4. **数据类型不一致**
   - 自动类型转换
   - 转换失败提示

5. **性能优化**
   - 使用Map索引加速查找
   - 避免嵌套循环
   - 及时释放内存

### ✅ 验证与测试

- [ ] 基础功能测试
  - [ ] Left Join正确性
  - [ ] Right Join正确性
  - [ ] Inner Join正确性
  - [ ] Outer Join正确性
- [ ] 边界测试
  - [ ] 空表处理
  - [ ] 单行数据
  - [ ] 大数据量（10万行）
  - [ ] 一对多匹配
- [ ] UI测试
  - [ ] 交互流畅性
  - [ ] 错误提示友好性
  - [ ] 进度显示准确性

### 📊 成功指标

- 匹配准确率：100%
- 性能：10万行 < 5秒
- 用户满意度：易用性 > 9/10

---

## 2️⃣ 列操作工具

**路由：** `/tools/columns`  
**优先级：** ⭐⭐⭐⭐⭐ 极高  
**预计时间：** 1-2天  
**市场需求：** 🔥🔥🔥🔥 高

### 📝 功能需求

#### 核心功能
1. **列删除**
   - 多选删除（复选框）
   - 批量删除
   - 撤销功能

2. **列顺序调整**
   - 拖拽排序
   - 左移/右移按钮
   - 移到最前/最后

3. **列重命名**
   - 单列重命名
   - 批量重命名（前缀/后缀）
   - 正则替换

4. **列拆分**
   - 按分隔符拆分（逗号、空格、竖线等）
   - 按固定长度拆分
   - 正则表达式拆分
   - 拆分预览

5. **列合并**
   - 多列合并为一列
   - 自定义分隔符
   - 合并预览

6. **列复制**
   - 复制为新列
   - 可重命名

7. **添加计算列**
   - 基础运算（加减乘除）
   - 字符串拼接
   - 条件判断（IF）
   - 日期计算

### 🎨 UI/UX设计要求

#### 布局结构
```
┌─────────────────────────────────────────┐
│  文件上传区                              │
└─────────────────────────────────────────┘
┌─────────────────────────────────────────┐
│  列列表（拖拽 + 复选框）                 │
│  [列A] [重命名] [拆分] [删除]            │
│  [列B] [重命名] [拆分] [删除]            │
│  ...                                    │
└─────────────────────────────────────────┘
┌─────────────────────────────────────────┐
│  操作区                                  │
│  [删除选中] [合并列] [添加计算列]       │
└─────────────────────────────────────────┘
┌─────────────────────────────────────────┐
│  预览区（前10行）                        │
└─────────────────────────────────────────┘
┌─────────────────────────────────────────┐
│  [应用更改并下载]                        │
└─────────────────────────────────────────┘
```

#### 交互细节
- 拖拽时显示虚线占位
- 操作实时预览
- 支持Ctrl+Z撤销
- 操作历史记录

### 💻 技术实现细节

#### 类型定义 (`types.ts`)
```typescript
export type ColumnOperation = 
  | 'delete'
  | 'rename'
  | 'split'
  | 'merge'
  | 'copy'
  | 'calculate'
  | 'reorder'

export interface ColumnConfig {
  name: string
  index: number
  selected: boolean
  operations: ColumnOperation[]
}

export interface SplitConfig {
  column: string
  delimiter: string
  maxSplits?: number
}

export interface MergeConfig {
  columns: string[]
  newName: string
  delimiter: string
}

export interface CalculateConfig {
  newName: string
  formula: string
  columns: string[]
}
```

#### 核心功能实现
```typescript
// 列拆分
const splitColumn = (data: any[][], colIndex: number, delimiter: string) => {
  return data.map(row => {
    const value = String(row[colIndex] || '')
    const parts = value.split(delimiter)
    const newRow = [...row]
    newRow.splice(colIndex, 1, ...parts)
    return newRow
  })
}

// 列合并
const mergeColumns = (data: any[][], colIndices: number[], delimiter: string) => {
  return data.map(row => {
    const values = colIndices.map(i => row[i])
    const merged = values.join(delimiter)
    const newRow = row.filter((_, i) => !colIndices.includes(i))
    newRow.push(merged)
    return newRow
  })
}

// 计算列
const addCalculatedColumn = (data: any[][], formula: string) => {
  // 支持简单公式：{A} + {B}, {A} * 2, etc.
  return data.map(row => {
    const result = evaluateFormula(formula, row)
    return [...row, result]
  })
}
```

### 🔍 边界情况处理

1. **列名重复**
   - 自动添加数字后缀
   - 用户确认

2. **拆分列数不一致**
   - 空值填充
   - 最大拆分数限制

3. **计算列错误**
   - 公式验证
   - 错误单元格标记

4. **性能优化**
   - 大数据量分批处理
   - 虚拟滚动预览

### ✅ 验证与测试

- [ ] 所有操作功能正常
- [ ] 拖拽交互流畅
- [ ] 预览准确
- [ ] 大数据量性能

---

## 💡 优先级2: 增强工具

---

## 3️⃣ 模板填充工具

**路由：** `/tools/template`  
**优先级：** ⭐⭐⭐⭐ 高  
**预计时间：** 2-3天  
**市场需求：** 🔥🔥🔥 中高

### 📝 功能需求

#### 核心功能
1. **双文件上传**
   - 模板文件（含占位符 `{{变量名}}`）
   - 数据源文件（Excel）

2. **占位符识别**
   - 自动扫描 `{{变量名}}` 格式
   - 显示所有占位符列表
   - 占位符位置标记

3. **字段映射**
   - 占位符 → 数据列 映射
   - 自动匹配（名称相同）
   - 手动调整
   - 未映射提醒

4. **批量生成**
   - 每行数据生成一个文件
   - 文件命名规则：
     - 自定义模板（如 `合同_{姓名}_{日期}.xlsx`）
     - 序号（如 `模板_001.xlsx`）
   - 进度显示

5. **预览功能**
   - 预览第一份生成结果
   - 检查映射正确性

6. **批量下载**
   - ZIP打包所有文件
   - 文件数量统计

#### 高级功能
7. **公式支持**
   - 在模板中使用简单公式
   - 如：`{{价格 * 数量}}`

8. **条件显示**
   - `{{if 条件}}...{{endif}}`
   - 根据数据动态显示内容

9. **日期格式化**
   - `{{日期|YYYY-MM-DD}}`
   - 自定义日期格式

### 🎨 UI/UX设计要求

#### 布局结构
```
┌─────────────────────────────────────────┐
│  Step 1: 上传文件                        │
│  [模板文件] [数据源文件]                 │
└─────────────────────────────────────────┘
┌─────────────────────────────────────────┐
│  Step 2: 字段映射                        │
│  占位符列表 → 数据列下拉选择             │
└─────────────────────────────────────────┘
┌─────────────────────────────────────────┐
│  Step 3: 文件命名规则                    │
│  [自定义] 或 [序号]                      │
└─────────────────────────────────────────┘
┌─────────────────────────────────────────┐
│  Step 4: 预览与生成                      │
│  [预览第一份] [开始批量生成]             │
└─────────────────────────────────────────┘
```

#### 交互细节
- 步骤式向导（Wizard）
- 映射表可视化
- 预览弹窗
- 生成进度条

### 💻 技术实现细节

#### 类型定义 (`types.ts`)
```typescript
export interface Placeholder {
  name: string
  positions: { sheet: string; cell: string }[]
}

export interface FieldMapping {
  placeholder: string
  dataColumn: string
  format?: string  // 日期格式等
}

export interface TemplateConfig {
  mappings: FieldMapping[]
  namingPattern: string
  useSequence: boolean
}
```

#### 核心算法
```typescript
// 扫描占位符
const scanPlaceholders = (workbook: XLSX.WorkBook): Placeholder[] => {
  const placeholders: Placeholder[] = []
  const regex = /\{\{([^}]+)\}\}/g
  
  workbook.SheetNames.forEach(sheetName => {
    const worksheet = workbook.Sheets[sheetName]
    const range = XLSX.utils.decode_range(worksheet['!ref'] || 'A1')
    
    for (let R = range.s.r; R <= range.e.r; R++) {
      for (let C = range.s.c; C <= range.e.c; C++) {
        const cellAddress = XLSX.utils.encode_cell({ r: R, c: C })
        const cell = worksheet[cellAddress]
        if (cell && cell.v) {
          const matches = String(cell.v).match(regex)
          if (matches) {
            matches.forEach(match => {
              const name = match.slice(2, -2).trim()
              // 记录占位符和位置
            })
          }
        }
      }
    }
  })
  
  return placeholders
}

// 填充模板
const fillTemplate = (template: XLSX.WorkBook, data: any[], mappings: FieldMapping[]) => {
  const filled = XLSX.utils.book_new()
  
  // 复制模板结构
  template.SheetNames.forEach(sheetName => {
    const worksheet = { ...template.Sheets[sheetName] }
    
    // 替换占位符
    mappings.forEach(mapping => {
      const value = data[mapping.dataColumn]
      // 在worksheet中查找并替换
    })
    
    XLSX.utils.book_append_sheet(filled, worksheet, sheetName)
  })
  
  return filled
}
```

### 🔍 边界情况处理

1. **未映射占位符**
   - 保留原样或删除
   - 用户选择

2. **数据缺失**
   - 填充默认值
   - 标记为空

3. **文件命名冲突**
   - 自动添加序号

4. **大批量生成**
   - 分批处理
   - 内存控制

### ✅ 验证与测试

- [ ] 占位符识别准确
- [ ] 映射功能完整
- [ ] 批量生成正确
- [ ] ZIP打包正常

---

## 4️⃣ 数据验证工具

**路由：** `/tools/validator`  
**优先级：** ⭐⭐⭐⭐ 高  
**预计时间：** 2-3天  
**市场需求：** 🔥🔥🔥 中高

### 📝 功能需求

#### 核心验证规则
1. **必填项检查**
   - 选择必填列
   - 检测空值
   - 标记空值行

2. **数据类型验证**
   - 数字类型
   - 日期类型
   - 邮箱格式
   - 手机号格式（中国11位）
   - URL格式
   - 身份证号

3. **数值范围检查**
   - 最小值/最大值
   - 区间范围
   - 正负数限制

4. **日期验证**
   - 日期格式检查
   - 日期范围（如：不能早于今天）
   - 逻辑检查（开始日期 < 结束日期）

5. **唯一性检查**
   - 检测重复值
   - 标记重复行

6. **自定义规则**
   - 正则表达式验证
   - JavaScript表达式验证

#### 高级功能
7. **跨列验证**
   - 列A + 列B = 列C
   - 列A > 列B

8. **条件验证**
   - IF-THEN规则
   - 如：如果类型=企业，则企业名称必填

9. **批量规则**
   - 保存规则模板
   - 导入/导出规则

### 🎨 UI/UX设计要求

#### 布局结构
```
┌─────────────────────────────────────────┐
│  文件上传                                │
└─────────────────────────────────────────┘
┌─────────────────────────────────────────┐
│  验证规则配置                            │
│  [添加规则] 按钮                         │
│  ┌─────────────────────────────────────┐│
│  │ 规则1: 列A - 必填项                  ││
│  │ 规则2: 列B - 数字类型 (0-100)       ││
│  │ 规则3: 列C - 邮箱格式                ││
│  └─────────────────────────────────────┘│
└─────────────────────────────────────────┘
┌─────────────────────────────────────────┐
│  [开始验证] 按钮                         │
└─────────────────────────────────────────┘
┌─────────────────────────────────────────┐
│  验证结果                                │
│  - 通过: 1000行                          │
│  - 错误: 50行                            │
│  - 警告: 10行                            │
└─────────────────────────────────────────┘
┌─────────────────────────────────────────┐
│  错误详情表格                            │
│  行号 | 列名 | 错误类型 | 当前值        │
└─────────────────────────────────────────┘
```

#### 交互细节
- 规则卡片可拖拽排序
- 错误详情可点击定位
- 统计图表可视化
- 导出错误报告

### 💻 技术实现细节

#### 类型定义 (`types.ts`)
```typescript
export type ValidationType = 
  | 'required'
  | 'type'
  | 'range'
  | 'format'
  | 'unique'
  | 'custom'

export interface ValidationRule {
  id: string
  column: string
  type: ValidationType
  config: {
    // 根据type不同，config内容不同
    dataType?: 'number' | 'date' | 'email' | 'phone'
    min?: number
    max?: number
    pattern?: string  // 正则表达式
    customFn?: string // 自定义函数
  }
  message: string  // 错误提示
}

export interface ValidationError {
  row: number
  column: string
  rule: string
  value: any
  message: string
  severity: 'error' | 'warning'
}

export interface ValidationResult {
  totalRows: number
  passedRows: number
  errorRows: number
  warningRows: number
  errors: ValidationError[]
  timeElapsed: number
}
```

#### 核心验证逻辑
```typescript
// 验证器工厂
const createValidator = (rule: ValidationRule) => {
  switch (rule.type) {
    case 'required':
      return (value: any) => {
        return value !== null && value !== undefined && String(value).trim() !== ''
      }
    
    case 'type':
      if (rule.config.dataType === 'email') {
        return (value: any) => {
          const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
          return regex.test(String(value))
        }
      }
      if (rule.config.dataType === 'phone') {
        return (value: any) => {
          const regex = /^1[3-9]\d{9}$/
          return regex.test(String(value))
        }
      }
      // 其他类型...
      
    case 'range':
      return (value: any) => {
        const num = Number(value)
        if (isNaN(num)) return false
        if (rule.config.min !== undefined && num < rule.config.min) return false
        if (rule.config.max !== undefined && num > rule.config.max) return false
        return true
      }
    
    case 'unique':
      // 需要在所有数据的上下文中验证
      return null  // 特殊处理
    
    case 'custom':
      return (value: any) => {
        try {
          const fn = new Function('value', rule.config.customFn!)
          return fn(value)
        } catch {
          return false
        }
      }
  }
}

// 执行验证
const validateData = (data: any[][], rules: ValidationRule[]): ValidationResult => {
  const errors: ValidationError[] = []
  const headers = data[0]
  const dataRows = data.slice(1)
  
  // 为每个规则创建验证器
  const validators = rules.map(rule => ({
    rule,
    colIndex: headers.indexOf(rule.column),
    validator: createValidator(rule)
  }))
  
  // 唯一性检查需要特殊处理
  const uniqueChecks = new Map<string, Set<any>>()
  
  dataRows.forEach((row, rowIndex) => {
    validators.forEach(({ rule, colIndex, validator }) => {
      const value = row[colIndex]
      
      if (rule.type === 'unique') {
        if (!uniqueChecks.has(rule.column)) {
          uniqueChecks.set(rule.column, new Set())
        }
        const valueSet = uniqueChecks.get(rule.column)!
        if (valueSet.has(value)) {
          errors.push({
            row: rowIndex + 2,
            column: rule.column,
            rule: rule.type,
            value,
            message: rule.message,
            severity: 'error'
          })
        } else {
          valueSet.add(value)
        }
      } else if (validator) {
        if (!validator(value)) {
          errors.push({
            row: rowIndex + 2,
            column: rule.column,
            rule: rule.type,
            value,
            message: rule.message,
            severity: 'error'
          })
        }
      }
    })
  })
  
  return {
    totalRows: dataRows.length,
    passedRows: dataRows.length - errors.length,
    errorRows: errors.length,
    warningRows: 0,
    errors,
    timeElapsed: 0
  }
}
```

### 🔍 边界情况处理

1. **规则冲突**
   - 检测冲突
   - 优先级设置

2. **性能优化**
   - 大数据量分批验证
   - 提前终止（错误数过多）

3. **自定义函数安全**
   - 沙箱执行
   - 超时控制

### ✅ 验证与测试

- [ ] 所有验证类型正常
- [ ] 错误检测准确
- [ ] 性能可接受
- [ ] 报告清晰

---

## 5️⃣ 二维码生成器

**路由：** `/tools/qrcode`  
**优先级：** ⭐⭐⭐ 中  
**预计时间：** 2天  
**市场需求：** 🔥🔥🔥 中高

### 📝 功能需求

#### 核心功能
1. **数据上传**
   - 上传Excel文件
   - 选择Sheet
   - 选择数据列（二维码内容）

2. **二维码配置**
   - 尺寸（100-500px）
   - 容错率（L/M/Q/H）
   - 前景色
   - 背景色
   - Logo嵌入（可选）

3. **批量生成**
   - 为每行数据生成二维码
   - 实时预览（前10个）
   - 进度显示

4. **输出方式**
   - **方式1：** 嵌入原Excel（每行后添加二维码图片）
   - **方式2：** 批量导出PNG图片（ZIP打包）
   - **方式3：** 生成二维码清单（Excel + 图片列）

5. **文件命名**
   - 使用某列作为文件名
   - 序号命名

#### 高级功能
6. **二维码类型**
   - 普通文本
   - URL链接
   - WiFi配置
   - 名片信息（vCard）

7. **批量打印**
   - A4纸排版
   - 每页数量可调
   - PDF导出

### 🎨 UI/UX设计要求

#### 布局结构
```
┌─────────────────────────────────────────┐
│  文件上传                                │
└─────────────────────────────────────────┘
┌─────────────────────────────────────────┐
│  数据列选择                              │
│  [下拉选择要生成二维码的列]             │
└─────────────────────────────────────────┘
┌─────────────────────────────────────────┐
│  二维码配置                              │
│  尺寸: [滑块] 容错率: [下拉]             │
│  颜色: [前景色] [背景色]                 │
│  Logo: [上传]                            │
└─────────────────────────────────────────┘
┌─────────────────────────────────────────┐
│  预览区（前10个二维码）                  │
└─────────────────────────────────────────┘
┌─────────────────────────────────────────┐
│  输出方式选择                            │
│  ○ 嵌入Excel  ○ 导出图片  ○ 清单       │
└─────────────────────────────────────────┘
┌─────────────────────────────────────────┐
│  [开始生成] 按钮                         │
└─────────────────────────────────────────┘
```

#### 交互细节
- 实时预览第一个二维码
- 颜色选择器
- 二维码可扫描测试

### 💻 技术实现细节

**依赖库：** `qrcode` 或 `qrcode.react`

```bash
npm install qrcode
```

#### 类型定义 (`types.ts`)
```typescript
export interface QRConfig {
  size: number
  errorCorrectionLevel: 'L' | 'M' | 'Q' | 'H'
  foregroundColor: string
  backgroundColor: string
  logo?: File
  dataColumn: string
  outputMode: 'embed' | 'images' | 'sheet'
  fileNameColumn?: string
}
```

#### 核心实现
```typescript
import QRCode from 'qrcode'

// 生成单个二维码
const generateQRCode = async (text: string, config: QRConfig): Promise<string> => {
  return await QRCode.toDataURL(text, {
    width: config.size,
    errorCorrectionLevel: config.errorCorrectionLevel,
    color: {
      dark: config.foregroundColor,
      light: config.backgroundColor
    }
  })
}

// 批量生成
const batchGenerateQRCodes = async (data: any[][], config: QRConfig) => {
  const colIndex = headers.indexOf(config.dataColumn)
  const qrCodes: string[] = []
  
  for (let i = 0; i < data.length; i++) {
    const text = String(data[i][colIndex])
    const qrDataURL = await generateQRCode(text, config)
    qrCodes.push(qrDataURL)
    
    // 更新进度
    setProgress((i + 1) / data.length * 100)
  }
  
  return qrCodes
}

// 嵌入Excel（SheetJS不直接支持图片，需要特殊处理）
// 建议使用方式2或方式3
```

### 🔍 边界情况处理

1. **数据过长**
   - URL缩短
   - 提示优化

2. **Logo尺寸**
   - 自动缩放
   - 不遮挡数据

3. **批量数量限制**
   - 建议<1000个
   - 分批处理

### ✅ 验证与测试

- [ ] 二维码可扫描
- [ ] 批量生成正常
- [ ] 图片质量清晰
- [ ] 文件命名正确

---

## 📊 优先级3: 特色工具

---

## 6️⃣ 数据统计工具

**路由：** `/tools/statistics`  
**优先级：** ⭐⭐⭐ 中  
**预计时间：** 3-4天  
**技术依赖：** Chart.js

### 📝 功能需求

#### 核心统计
1. **基础统计**
   - 求和（SUM）
   - 平均值（AVG）
   - 最大值（MAX）
   - 最小值（MIN）
   - 中位数（MEDIAN）
   - 标准差（STDEV）
   - 数量统计（COUNT）

2. **分组统计**
   - 按列分组
   - 多维度交叉
   - 汇总表生成

3. **透视表**
   - 行字段
   - 列字段
   - 值字段
   - 聚合函数选择

4. **图表生成**
   - 柱状图
   - 饼图
   - 折线图
   - 散点图
   - 雷达图

5. **频率分布**
   - 区间设置
   - 直方图
   - 累积分布

6. **唯一值统计**
   - 去重计数
   - 出现频次

#### 输出
7. **统计报告**
   - Excel格式
   - HTML报告（带图表）
   - PDF导出

### 💻 技术实现

**依赖库：**
```bash
npm install chart.js react-chartjs-2
npm install jspdf  # PDF导出
```

---

## 7️⃣ 数据生成器

**路由：** `/tools/generator`  
**优先级：** ⭐⭐ 低  
**预计时间：** 1-2天

### 📝 功能需求

#### 数据类型
1. **基础类型**
   - 中文姓名
   - 英文姓名
   - 手机号（11位）
   - 邮箱
   - 身份证号
   - 地址（省市区）
   - 公司名

2. **数字类型**
   - 随机整数
   - 随机小数
   - 序号

3. **日期时间**
   - 日期范围
   - 时间戳
   - 格式化日期

4. **自定义**
   - 正则表达式生成
   - 列表随机选择
   - 公式生成

#### 配置
5. **批量设置**
   - 生成行数
   - 多列配置
   - 列间关联

### 💻 技术实现

**依赖库：**
```bash
npm install faker  # 或 @faker-js/faker
```

---

## 8️⃣ 公式计算器

**路由：** `/tools/calculator`  
**优先级：** ⭐⭐ 低  
**预计时间：** 2天

### 📝 功能需求

#### 核心功能
1. **列选择**
   - 选择要计算的列

2. **公式配置**
   - 加减乘除
   - 百分比
   - 增长率
   - 自定义公式

3. **结果输出**
   - 新增列
   - 替换原列

---

## 🚫 优先级4: 暂不推荐

---

## 9️⃣ Excel美化工具

**状态：** ⚠️ 技术限制  
**问题：** SheetJS免费版对样式支持非常有限

**建议：** 暂不开发或使用付费库

---

## 🔟 密码移除工具

**状态：** ⚠️ 合法性风险  
**问题：** 
- 仅支持工作表保护（价值有限）
- 不支持文件密码（核心需求）
- 可能被用于非法目的

**建议：** 暂不开发

---

## 📊 开发时间表

### Week 1: 核心补充
- **Day 1-2:** 数据关联工具 (VLOOKUP)
- **Day 3-4:** 列操作工具
- **Day 5:** 测试与优化

### Week 2: 增强功能
- **Day 1-3:** 模板填充工具
- **Day 4-5:** 数据验证工具

### Week 3: 特色功能
- **Day 1-2:** 二维码生成器
- **Day 3-5:** 数据统计工具（可选）

### Week 4: 补充与优化
- **Day 1-2:** 数据生成器（快速）
- **Day 3-5:** 整体测试、性能优化、文档完善

---

## ✅ 验收标准

### 功能完整性
- [ ] 所有核心功能实现
- [ ] 边界情况处理完善
- [ ] 错误处理友好

### 代码质量
- [ ] TypeScript类型完整
- [ ] 代码规范统一
- [ ] 注释清晰
- [ ] 无Lint错误

### 用户体验
- [ ] UI美观统一
- [ ] 交互流畅
- [ ] 提示清晰
- [ ] 性能良好

### 商业级标准
- [ ] 数据完整性
- [ ] 格式保留
- [ ] 进度反馈
- [ ] 日志完善
- [ ] 可撤销
- [ ] 批量处理

---

## 📚 参考资源

### 技术文档
- SheetJS官方文档: https://docs.sheetjs.com/
- Chart.js文档: https://www.chartjs.org/
- QRCode.js: https://github.com/soldair/node-qrcode
- Faker.js: https://fakerjs.dev/

### 设计参考
- 保持与现有8个工具一致的设计风格
- 参考 `.cursorrules` 中的设计规范
- 使用 Lucide React 图标
- 黑白极简 + 蓝色强调

### 开发规范
- 严格遵循 `.cursorrules`
- 每个工具独立模块
- 完整的类型定义
- 详细的日志系统
- 商业级错误处理

---

## 🎯 成功指标

完成后项目将达到：

```
工具总数: 18个
核心工具: 13个 (72%)
特色工具: 5个 (28%)

功能覆盖:
- Excel基础操作: 100%
- 数据处理: 100%
- 数据分析: 80%
- 办公自动化: 90%

市场竞争力: ⭐⭐⭐⭐⭐
商业价值: 极高
用户满意度目标: 9/10
```

---

**准备好了吗？让我们开始实现这些强大的工具！** 🚀

**建议顺序：** 数据关联工具 → 列操作工具 → 模板填充工具 → 数据验证工具 → 其他

**开发原则：** 质量优于速度，完善优于数量！

