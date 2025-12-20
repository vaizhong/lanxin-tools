import { Link } from 'react-router-dom'
import { 
  Split, 
  Combine, 
  RefreshCw, 
  Filter, 
  Sparkles, 
  GitCompare, 
  Search, 
  LayoutGrid,
  ArrowRight,
  Github,
  Lock,
  Zap,
  BookOpen,
  Link2,
  Columns as ColumnsIcon,
  FileText,
  CheckSquare,
  QrCode,
  Database,
  Calculator,
  FileStack,
  Scissors,
  Image,
  Droplet,
  Key,
  FileEdit,
  BookmarkPlus,
  MessageSquare,
  Info,
  Minimize2,
  Repeat,
  Crop as CropIcon,
  Grid3x3,
  Maximize2,
  RotateCw,
  Square,
  Film,
  Wand2,
  Shield,
  MapPin,
  Navigation,
  Map,
  Camera,
  Table,
  FileCode
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useTranslation } from '../i18n'
import SEO from '../components/seo/SEO'
import StructuredData from '../components/seo/StructuredData'

interface Tool {
  id: string
  name: string
  desc: string
  path: string
  status: 'active' | 'coming'
  icon: LucideIcon
  category: 'pdf' | 'image' | 'excel' | 'map'
}

const tools: Tool[] = [
  // PDF工具集
  {
    id: 'pdf-merger',
    name: 'PDF 合并',
    desc: '多个PDF文件合并为一个',
    path: '/tools/pdf-merger',
    status: 'active',
    icon: FileStack,
    category: 'pdf',
  },
  {
    id: 'pdf-splitter',
    name: 'PDF 拆分',
    desc: '按页数、范围或提取页面拆分',
    path: '/tools/pdf-splitter',
    status: 'active',
    icon: Scissors,
    category: 'pdf',
  },
  {
    id: 'pdf-to-image',
    name: 'PDF 转图片',
    desc: 'PDF每页转换为图片（PNG/JPG/WebP）',
    path: '/tools/pdf-to-image',
    status: 'active',
    icon: Image,
    category: 'pdf',
  },
  {
    id: 'image-to-pdf',
    name: '图片转 PDF',
    desc: '多张图片合并为一个PDF文件',
    path: '/tools/image-to-pdf',
    status: 'active',
    icon: FileText,
    category: 'pdf',
  },
  {
    id: 'pdf-watermark',
    name: 'PDF 添加水印',
    desc: '添加文字或图片水印保护文档',
    path: '/tools/pdf-watermark',
    status: 'active',
    icon: Droplet,
    category: 'pdf',
  },
  {
    id: 'pdf-encrypt',
    name: 'PDF 加密/解密',
    desc: '设置密码保护或移除密码限制',
    path: '/tools/pdf-encrypt',
    status: 'active',
    icon: Key,
    category: 'pdf',
  },
  {
    id: 'pdf-pages',
    name: 'PDF 页面管理',
    desc: '删除、旋转、重排页面',
    path: '/tools/pdf-pages',
    status: 'active',
    icon: FileEdit,
    category: 'pdf',
  },
  {
    id: 'pdf-bookmarks',
    name: 'PDF 书签管理',
    desc: '添加目录书签，方便导航',
    path: '/tools/pdf-bookmarks',
    status: 'active',
    icon: BookmarkPlus,
    category: 'pdf',
  },
  {
    id: 'pdf-annotations',
    name: 'PDF 注释工具',
    desc: '添加文字、形状、高亮注释',
    path: '/tools/pdf-annotations',
    status: 'active',
    icon: MessageSquare,
    category: 'pdf',
  },
  {
    id: 'pdf-metadata',
    name: 'PDF 元数据编辑',
    desc: '编辑标题、作者等信息',
    path: '/tools/pdf-metadata',
    status: 'active',
    icon: Info,
    category: 'pdf',
  },
  {
    id: 'html-to-pdf',
    name: 'HTML 转 PDF',
    desc: 'HTML代码、网页URL转换为PDF',
    path: '/tools/html-to-pdf',
    status: 'active',
    icon: FileText,
    category: 'pdf',
  },
  {
    id: 'markdown-to-pdf',
    name: 'Markdown 转 PDF',
    desc: 'Markdown文档转换为PDF或HTML',
    path: '/tools/markdown-to-pdf',
    status: 'active',
    icon: BookOpen,
    category: 'pdf',
  },
  
  // 地图工具集
  {
    id: 'coordinate-converter',
    name: '坐标转换',
    desc: 'WGS84、GCJ02、BD09坐标系统互转',
    path: '/tools/coordinate-converter',
    status: 'active',
    icon: Navigation,
    category: 'map',
  },
  {
    id: 'distance-measurement',
    name: '距离测量',
    desc: '点击地图测量距离和面积',
    path: '/tools/distance-measurement',
    status: 'active',
    icon: MapPin,
    category: 'map',
  },
  {
    id: 'map-annotation',
    name: '地图标注',
    desc: '在地图上添加和管理标记点',
    path: '/tools/map-annotation',
    status: 'active',
    icon: Map,
    category: 'map',
  },
  {
    id: 'geocoding',
    name: '地点转坐标',
    desc: '输入地址转换为地理坐标',
    path: '/tools/geocoding',
    status: 'active',
    icon: Search,
    category: 'map',
  },
  {
    id: 'reverse-geocoding',
    name: '坐标转地点',
    desc: '输入坐标转换为详细地址',
    path: '/tools/reverse-geocoding',
    status: 'active',
    icon: Navigation,
    category: 'map',
  },
  {
    id: 'map-screenshot',
    name: '地图截图/导出',
    desc: '自定义截图区域，导出PNG/JPG/PDF',
    path: '/tools/map-screenshot',
    status: 'active',
    icon: Camera,
    category: 'map',
  },
  {
    id: 'geofence',
    name: '地理围栏',
    desc: '绘制围栏，检测坐标点是否在围栏内',
    path: '/tools/geofence',
    status: 'active',
    icon: Shield,
    category: 'map',
  },
  {
    id: 'route-planner',
    name: '路径规划可视化',
    desc: '添加起点、终点和途经点，可视化路径',
    path: '/tools/route-planner',
    status: 'active',
    icon: Navigation,
    category: 'map',
  },
  {
    id: 'heatmap',
    name: '热力图生成',
    desc: '根据坐标点数据生成热力图，可视化密度',
    path: '/tools/heatmap',
    status: 'active',
    icon: Wand2,
    category: 'map',
  },
  
  // 图片工具集
  {
    id: 'image-compressor',
    name: '图片压缩',
    desc: '批量压缩图片，减小体积',
    path: '/tools/image-compressor',
    status: 'active',
    icon: Minimize2,
    category: 'image',
  },
  {
    id: 'image-converter',
    name: '图片格式转换',
    desc: '转换为 JPG/PNG/WebP/BMP',
    path: '/tools/image-converter',
    status: 'active',
    icon: Repeat,
    category: 'image',
  },
  {
    id: 'image-cropper',
    name: '图片裁剪',
    desc: '多比例裁剪，常用尺寸预设',
    path: '/tools/image-cropper',
    status: 'active',
    icon: CropIcon,
    category: 'image',
  },
  {
    id: 'image-merger',
    name: '图片拼接/合并',
    desc: '横向、纵向、网格拼接',
    path: '/tools/image-merger',
    status: 'active',
    icon: Grid3x3,
    category: 'image',
  },
  {
    id: 'image-watermark',
    name: '图片水印',
    desc: '添加文字或图片水印',
    path: '/tools/image-watermark',
    status: 'active',
    icon: Droplet,
    category: 'image',
  },
  {
    id: 'image-resizer',
    name: '图片尺寸调整',
    desc: '批量缩放，多种模式',
    path: '/tools/image-resizer',
    status: 'active',
    icon: Maximize2,
    category: 'image',
  },
  {
    id: 'image-rotate',
    name: '图片旋转/翻转',
    desc: '90°/180°/270°旋转，水平/垂直翻转',
    path: '/tools/image-rotate',
    status: 'active',
    icon: RotateCw,
    category: 'image',
  },
  {
    id: 'image-border',
    name: '图片边框/圆角',
    desc: '添加边框、圆角、阴影效果',
    path: '/tools/image-border',
    status: 'active',
    icon: Square,
    category: 'image',
  },
  {
    id: 'gif-maker',
    name: 'GIF 动图制作',
    desc: '多张图片合成GIF动画',
    path: '/tools/gif-maker',
    status: 'active',
    icon: Film,
    category: 'image',
  },
  {
    id: 'image-filter',
    name: '图片滤镜',
    desc: '15种滤镜效果，参数自定义',
    path: '/tools/image-filter',
    status: 'active',
    icon: Wand2,
    category: 'image',
  },
  {
    id: 'image-color-picker',
    name: '图片取色器',
    desc: '点击提取颜色，生成调色板',
    path: '/tools/image-color-picker',
    status: 'active',
    icon: Droplet,
    category: 'image',
  },
  {
    id: 'image-exif',
    name: '图片EXIF信息',
    desc: '查看、编辑、清除EXIF元数据',
    path: '/tools/image-exif',
    status: 'active',
    icon: Info,
    category: 'image',
  },
  {
    id: 'image-compare',
    name: '图片对比',
    desc: '并排、滑动、叠加对比，差异分析',
    path: '/tools/image-compare',
    status: 'active',
    icon: GitCompare,
    category: 'image',
  },
  {
    id: 'image-mosaic',
    name: '图片马赛克/模糊',
    desc: '选择区域添加马赛克、模糊效果',
    path: '/tools/image-mosaic',
    status: 'active',
    icon: Shield,
    category: 'image',
  },
  {
    id: 'image-collage',
    name: '照片拼图',
    desc: '多种拼图模板，自由布局，社交分享',
    path: '/tools/image-collage',
    status: 'active',
    icon: Grid3x3,
    category: 'image',
  },
  
  // Excel工具集
  {
    id: 'splitter',
    name: 'Excel 拆分',
    desc: '按固定行数拆分大型文件',
    path: '/tools/splitter',
    status: 'active',
    icon: Split,
    category: 'excel',
  },
  {
    id: 'merger',
    name: 'Excel 合并',
    desc: '多个文件合并为一个',
    path: '/tools/merger',
    status: 'active',
    icon: Combine,
    category: 'excel',
  },
  {
    id: 'converter',
    name: '格式转换',
    desc: 'Excel / CSV / JSON / HTML',
    path: '/tools/converter',
    status: 'active',
    icon: RefreshCw,
    category: 'excel',
  },
  
  {
    id: 'dedup',
    name: 'Excel 去重',
    desc: '智能去除重复数据行',
    path: '/tools/dedup',
    status: 'active',
    icon: Filter,
    category: 'excel',
  },
  {
    id: 'cleaner',
    name: '数据清洗',
    desc: '批量清理和规范化数据',
    path: '/tools/cleaner',
    status: 'active',
    icon: Sparkles,
    category: 'excel',
  },
  {
    id: 'compare',
    name: '数据对比',
    desc: '对比两个Excel文件差异',
    path: '/tools/compare',
    status: 'active',
    icon: GitCompare,
    category: 'excel',
  },
  {
    id: 'filter',
    name: '数据筛选',
    desc: '按条件筛选提取数据',
    path: '/tools/filter',
    status: 'active',
    icon: Search,
    category: 'excel',
  },
  {
    id: 'classify',
    name: '数据分类',
    desc: '按列值自动分类拆分',
    path: '/tools/categorizer',
    status: 'active',
    icon: LayoutGrid,
    category: 'excel',
  },
  {
    id: 'vlookup',
    name: '数据关联',
    desc: '类似VLOOKUP或SQL JOIN',
    path: '/tools/vlookup',
    status: 'active',
    icon: Link2,
    category: 'excel',
  },
  {
    id: 'columns',
    name: '列操作',
    desc: '删除、重命名、拆分、合并列',
    path: '/tools/columns',
    status: 'active',
    icon: ColumnsIcon,
    category: 'excel',
  },
  {
    id: 'template',
    name: '模板填充',
    desc: '批量填充Excel模板',
    path: '/tools/template',
    status: 'active',
    icon: FileText,
    category: 'excel',
  },
  {
    id: 'validator',
    name: '数据验证',
    desc: '检查数据有效性和完整性',
    path: '/tools/validator',
    status: 'active',
    icon: CheckSquare,
    category: 'excel',
  },
  {
    id: 'qrcode',
    name: '二维码生成',
    desc: '批量生成二维码',
    path: '/tools/qrcode',
    status: 'active',
    icon: QrCode,
    category: 'excel',
  },
  {
    id: 'generator',
    name: '数据生成',
    desc: '生成测试数据',
    path: '/tools/generator',
    status: 'active',
    icon: Database,
    category: 'excel',
  },
  {
    id: 'calculator',
    name: '公式计算',
    desc: '批量执行公式计算',
    path: '/tools/calculator',
    status: 'active',
    icon: Calculator,
    category: 'excel',
  },
  {
    id: 'csv-viewer',
    name: 'CSV查看器/编辑器',
    desc: '在线查看、编辑、排序、筛选CSV文件',
    path: '/tools/csv-viewer',
    status: 'active',
    icon: Table,
    category: 'excel',
  },
  {
    id: 'text-diff',
    name: '文本差异对比',
    desc: '对比两个文本的差异，行级和字符级高亮',
    path: '/tools/text-diff',
    status: 'active',
    icon: FileCode,
    category: 'excel',
  },
]

export default function Home() {
  const { t, lang, setLang } = useTranslation()

  // 动态获取分类信息
  const categories = [
    { id: 'pdf', name: t('categories.pdf.name'), desc: t('categories.pdf.description') },
    { id: 'image', name: t('categories.image.name'), desc: t('categories.image.description') },
    { id: 'excel', name: t('categories.excel.name'), desc: t('categories.excel.description') },
    { id: 'map', name: t('categories.map.name'), desc: t('categories.map.description') },
  ]

  // 准备结构化数据
  const toolsForStructuredData = tools
    .filter(tool => tool.status === 'active')
    .map(tool => ({
      name: t(`tools.${tool.id}.name`) || tool.name,
      description: t(`tools.${tool.id}.desc`) || tool.desc,
      url: `${window.location.origin}${tool.path}`,
    }))

  return (
    <div className="min-h-screen bg-white text-black">
      <SEO
        title={t('site.name')}
        description={t('site.description')}
        keywords={t('site.keywords')}
        lang={lang}
        canonical={window.location.origin}
      />
      <StructuredData
        type="WebSite"
        name={t('site.name')}
        description={t('site.description')}
        url={window.location.origin}
        lang={lang}
        tools={toolsForStructuredData}
      />
      
      {/* Header */}
      <header className="border-b border-gray-200 bg-white sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 bg-black flex items-center justify-center">
                <span className="text-white font-bold text-sm">DT</span>
              </div>
              <div>
                <h1 className="text-lg font-bold tracking-tight">{t('site.name')}</h1>
              </div>
            </div>
            <nav className="flex items-center space-x-6">
              <a 
                href="https://github.com" 
                target="_blank" 
                rel="noopener noreferrer"
                className="flex items-center space-x-1.5 text-xs tracking-wider text-gray-500 hover:text-black transition-colors"
              >
                <Github size={14} />
                <span>GITHUB</span>
              </a>
              <a 
                href="#tools" 
                className="text-xs tracking-wider text-gray-500 hover:text-black transition-colors"
              >
                {t('ui.nav.tools')}
              </a>
              <a 
                href="#about" 
                className="text-xs tracking-wider text-gray-500 hover:text-black transition-colors"
              >
                {t('ui.nav.about')}
              </a>
              <a
                href="#tools"
                className="flex items-center space-x-1.5 px-4 py-1.5 bg-black text-white text-xs tracking-wider hover:bg-gray-800 transition-colors"
              >
                <span>{t('ui.nav.getStarted')}</span>
                <ArrowRight size={14} />
              </a>
              {/* 语言切换 */}
              <div className="flex items-center space-x-1 bg-white border border-gray-200 rounded px-1 py-0.5">
                <button
                  onClick={() => setLang('zh')}
                  className={`text-xs px-2 py-1 rounded transition-colors ${
                    lang === 'zh'
                      ? 'bg-black text-white'
                      : 'text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  {t('ui.common.language')}
                </button>
                <button
                  onClick={() => setLang('en')}
                  className={`text-xs px-2 py-1 rounded transition-colors ${
                    lang === 'en'
                      ? 'bg-black text-white'
                      : 'text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  {t('ui.common.english')}
                </button>
              </div>
            </nav>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="max-w-7xl mx-auto px-6 py-16">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          <div>
            <div className="inline-block px-3 py-1 border border-black text-xs tracking-widest mb-6">
              {t('ui.hero.badge')}
            </div>
            <h2 className="text-5xl font-bold tracking-tight leading-tight mb-6">
              {t('ui.hero.title')}
              <br />
              {t('ui.hero.subtitle')}
            </h2>
            <p className="text-base text-gray-600 leading-relaxed mb-8">
              {t('ui.hero.description')}
              <br />
              {t('ui.hero.features')}
            </p>
            <div className="flex items-center space-x-4">
              <a href="#tools" className="px-6 py-3 bg-black text-white text-sm tracking-wider hover:bg-gray-800 transition-colors">
                {t('ui.hero.getStarted')}
              </a>
              <a href="https://github.com" className="px-6 py-3 border border-gray-300 text-sm tracking-wider hover:border-black transition-colors">
                {t('ui.hero.viewSource')}
              </a>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div className="border border-gray-200 p-6 aspect-square flex items-center justify-center">
              <div className="text-center">
                <FileStack size={32} className="mx-auto mb-2 text-gray-900" strokeWidth={1.5} />
                <div className="text-xs text-gray-500">{t('ui.hero.icons.merge')}</div>
              </div>
            </div>
            <div className="border border-gray-200 p-6 aspect-square flex items-center justify-center">
              <div className="text-center">
                <Scissors size={32} className="mx-auto mb-2 text-gray-900" strokeWidth={1.5} />
                <div className="text-xs text-gray-500">{t('ui.hero.icons.split')}</div>
              </div>
            </div>
            <div className="border border-gray-200 p-6 aspect-square flex items-center justify-center">
              <div className="text-center">
                <Image size={32} className="mx-auto mb-2 text-gray-900" strokeWidth={1.5} />
                <div className="text-xs text-gray-500">{t('ui.hero.icons.convert')}</div>
              </div>
            </div>
            <div className="border border-gray-200 p-6 aspect-square flex items-center justify-center">
              <div className="text-center">
                <Droplet size={32} className="mx-auto mb-2 text-gray-900" strokeWidth={1.5} />
                <div className="text-xs text-gray-500">{t('ui.hero.icons.watermark')}</div>
              </div>
            </div>
            <div className="border border-gray-200 p-6 aspect-square flex items-center justify-center">
              <div className="text-center">
                <Key size={32} className="mx-auto mb-2 text-gray-900" strokeWidth={1.5} />
                <div className="text-xs text-gray-500">{t('ui.hero.icons.encrypt')}</div>
              </div>
            </div>
            <div className="border border-gray-200 p-6 aspect-square flex items-center justify-center">
              <div className="text-center">
                <FileText size={32} className="mx-auto mb-2 text-gray-900" strokeWidth={1.5} />
                <div className="text-xs text-gray-500">{t('ui.hero.icons.excel')}</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Tools Grid - 分类展示 */}
      <section id="tools" className="max-w-7xl mx-auto px-6 py-16 border-t border-gray-200">
        <div className="mb-12">
          <h3 className="text-2xl font-bold tracking-tight mb-2">{t('ui.tools.allTools')}</h3>
          <p className="text-sm text-gray-500">
            {tools.filter(t => t.status === 'active').length}{t('ui.tools.available')}
          </p>
        </div>
        
        {categories.map((category) => {
          const categoryTools = tools.filter(t => t.category === category.id)
          const activeCount = categoryTools.filter(t => t.status === 'active').length
          
          return (
            <div key={category.id} className="mb-12 last:mb-0">
              <div className="flex items-baseline justify-between mb-6 pb-3 border-b border-gray-200">
                <div>
                  <h4 className="text-lg font-bold tracking-tight">{category.name}</h4>
                  <p className="text-xs text-gray-500 mt-1">{category.desc}</p>
                </div>
                <div className="text-xs text-gray-400">
                  {activeCount} / {categoryTools.length}{t('ui.tools.availableCount')}
                </div>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                {categoryTools.map((tool) => (
                  <div key={tool.id}>
                    {tool.status === 'active' ? (
                      <Link
                        to={tool.path}
                        className="block border border-gray-200 hover:border-black transition-all group p-4"
                      >
                        <div className="flex items-center gap-3 mb-2">
                          <div className="w-9 h-9 flex items-center justify-center border border-gray-200 group-hover:border-black group-hover:bg-black transition-all">
                            <tool.icon 
                              size={18} 
                              className="text-gray-900 group-hover:text-white transition-colors" 
                              strokeWidth={1.5}
                            />
                          </div>
                          <h5 className="text-sm font-bold tracking-tight flex-1">
                            {t(`tools.${tool.id}.name`) || tool.name}
                          </h5>
                          <ArrowRight 
                            size={14} 
                            className="text-gray-300 group-hover:text-black group-hover:translate-x-0.5 transition-all" 
                            strokeWidth={2}
                          />
                        </div>
                        <p className="text-xs text-gray-500 leading-relaxed pl-12">
                          {t(`tools.${tool.id}.desc`) || tool.desc}
                        </p>
                      </Link>
                    ) : (
                      <div className="block border border-gray-200 cursor-not-allowed opacity-40 p-4">
                        <div className="flex items-center gap-3 mb-2">
                          <div className="w-9 h-9 flex items-center justify-center border border-gray-200">
                            <tool.icon size={18} className="text-gray-900" strokeWidth={1.5} />
                          </div>
                          <h5 className="text-sm font-bold tracking-tight flex-1">
                            {tool.name}
                          </h5>
                          <span className="text-[10px] text-gray-400 tracking-widest">
                            SOON
                          </span>
                        </div>
                        <p className="text-xs text-gray-500 leading-relaxed pl-12">
                          {tool.desc}
                        </p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )
        })}
      </section>

      {/* Features */}
      <section id="about" className="max-w-7xl mx-auto px-6 py-16 border-t border-gray-200">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div>
            <div className="w-12 h-12 border border-black flex items-center justify-center mb-4">
              <Lock size={24} strokeWidth={1.5} />
            </div>
            <h4 className="text-base font-bold tracking-tight mb-2">{t('ui.features.security.title')}</h4>
            <p className="text-sm text-gray-600 leading-relaxed">
              {t('ui.features.security.description')}
            </p>
          </div>
          <div>
            <div className="w-12 h-12 border border-black flex items-center justify-center mb-4">
              <Zap size={24} strokeWidth={1.5} />
            </div>
            <h4 className="text-base font-bold tracking-tight mb-2">{t('ui.features.performance.title')}</h4>
            <p className="text-sm text-gray-600 leading-relaxed">
              {t('ui.features.performance.description')}
            </p>
          </div>
          <div>
            <div className="w-12 h-12 border border-black flex items-center justify-center mb-4">
              <BookOpen size={24} strokeWidth={1.5} />
            </div>
            <h4 className="text-base font-bold tracking-tight mb-2">{t('ui.features.openSource.title')}</h4>
            <p className="text-sm text-gray-600 leading-relaxed">
              {t('ui.features.openSource.description')}
            </p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-gray-200 bg-black text-white mt-16">
        <div className="max-w-7xl mx-auto px-6 py-8">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-6 h-6 bg-white flex items-center justify-center">
                <span className="text-black font-bold text-xs">DT</span>
              </div>
              <span className="text-xs tracking-widest">{t('ui.footer.siteName')}</span>
            </div>
            <div className="flex items-center space-x-6 text-xs text-gray-400">
              <span>{t('ui.footer.copyright')}</span>
              <span>{t('ui.footer.poweredBy')}</span>
              <a href="https://github.com" className="hover:text-white transition-colors flex items-center space-x-1.5">
                <Github size={12} />
                <span>GitHub</span>
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}
