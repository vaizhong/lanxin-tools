import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { NotificationProvider } from './components/common/Notification'
import Home from './pages/Home'
import SplitterPage from './tools/splitter'
import MergerPage from './tools/merger'
import ConverterPage from './tools/converter'
import DedupPage from './tools/dedup'
import CleanerPage from './tools/cleaner'
import ComparePage from './tools/compare'
import FilterPage from './tools/filter'
import CategorizerPage from './tools/categorizer'
import VlookupPage from './tools/vlookup'
import ColumnsPage from './tools/columns'
import TemplatePage from './tools/template'
import ValidatorPage from './tools/validator'
import QRCodePage from './tools/qrcode'
import GeneratorPage from './tools/generator'
import CalculatorPage from './tools/calculator'
import PdfMergerPage from './tools/pdf-merger'
import PdfSplitterPage from './tools/pdf-splitter'
import PdfToImagePage from './tools/pdf-to-image'
import ImageToPdfPage from './tools/image-to-pdf'
import PdfWatermarkPage from './tools/pdf-watermark'
import PdfEncryptPage from './tools/pdf-encrypt'
import PdfPagesPage from './tools/pdf-pages'
import PdfBookmarksPage from './tools/pdf-bookmarks'
import PdfAnnotationsPage from './tools/pdf-annotations'
import PdfMetadataPage from './tools/pdf-metadata'
import ImageCompressorPage from './tools/image-compressor'
import ImageConverterPage from './tools/image-converter'
import ImageCropperPage from './tools/image-cropper'
import ImageMergerPage from './tools/image-merger'
import ImageWatermarkPage from './tools/image-watermark'
import ImageResizerPage from './tools/image-resizer'
import ImageRotatePage from './tools/image-rotate'
import ImageBorderPage from './tools/image-border'
import GifMakerPage from './tools/gif-maker'
import ImageFilterPage from './tools/image-filter'
import ImageColorPickerPage from './tools/image-color-picker'
import ImageExifPage from './tools/image-exif'
import ImageComparePage from './tools/image-compare'
import ImageMosaicPage from './tools/image-mosaic'
import ImageCollagePage from './tools/image-collage'
import HtmlToPdfPage from './tools/html-to-pdf'
import MarkdownToPdfPage from './tools/markdown-to-pdf'
import CoordinateConverterPage from './tools/coordinate-converter'
import DistanceMeasurementPage from './tools/distance-measurement'
import MapAnnotationPage from './tools/map-annotation'
import GeocodingPage from './tools/geocoding'
import ReverseGeocodingPage from './tools/reverse-geocoding'
import MapScreenshotPage from './tools/map-screenshot'
import GeofencePage from './tools/geofence'
import RoutePlannerPage from './tools/route-planner'
import HeatmapPage from './tools/heatmap'
import CsvViewerPage from './tools/csv-viewer'
import TextDiffPage from './tools/text-diff'

export default function App() {
  return (
    <NotificationProvider>
      <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/tools/splitter" element={<SplitterPage />} />
        <Route path="/tools/merger" element={<MergerPage />} />
        <Route path="/tools/converter" element={<ConverterPage />} />
        <Route path="/tools/dedup" element={<DedupPage />} />
        <Route path="/tools/cleaner" element={<CleanerPage />} />
        <Route path="/tools/compare" element={<ComparePage />} />
        <Route path="/tools/filter" element={<FilterPage />} />
        <Route path="/tools/categorizer" element={<CategorizerPage />} />
        <Route path="/tools/vlookup" element={<VlookupPage />} />
        <Route path="/tools/columns" element={<ColumnsPage />} />
        <Route path="/tools/template" element={<TemplatePage />} />
        <Route path="/tools/validator" element={<ValidatorPage />} />
        <Route path="/tools/qrcode" element={<QRCodePage />} />
        <Route path="/tools/generator" element={<GeneratorPage />} />
        <Route path="/tools/calculator" element={<CalculatorPage />} />
        <Route path="/tools/pdf-merger" element={<PdfMergerPage />} />
        <Route path="/tools/pdf-splitter" element={<PdfSplitterPage />} />
        <Route path="/tools/pdf-to-image" element={<PdfToImagePage />} />
        <Route path="/tools/image-to-pdf" element={<ImageToPdfPage />} />
        <Route path="/tools/pdf-watermark" element={<PdfWatermarkPage />} />
        <Route path="/tools/pdf-encrypt" element={<PdfEncryptPage />} />
        <Route path="/tools/pdf-pages" element={<PdfPagesPage />} />
        <Route path="/tools/pdf-bookmarks" element={<PdfBookmarksPage />} />
        <Route path="/tools/pdf-annotations" element={<PdfAnnotationsPage />} />
        <Route path="/tools/pdf-metadata" element={<PdfMetadataPage />} />
        <Route path="/tools/image-compressor" element={<ImageCompressorPage />} />
        <Route path="/tools/image-converter" element={<ImageConverterPage />} />
        <Route path="/tools/image-cropper" element={<ImageCropperPage />} />
        <Route path="/tools/image-merger" element={<ImageMergerPage />} />
        <Route path="/tools/image-watermark" element={<ImageWatermarkPage />} />
        <Route path="/tools/image-resizer" element={<ImageResizerPage />} />
        <Route path="/tools/image-rotate" element={<ImageRotatePage />} />
        <Route path="/tools/image-border" element={<ImageBorderPage />} />
        <Route path="/tools/gif-maker" element={<GifMakerPage />} />
        <Route path="/tools/image-filter" element={<ImageFilterPage />} />
        <Route path="/tools/image-color-picker" element={<ImageColorPickerPage />} />
        <Route path="/tools/image-exif" element={<ImageExifPage />} />
        <Route path="/tools/image-compare" element={<ImageComparePage />} />
        <Route path="/tools/image-mosaic" element={<ImageMosaicPage />} />
        <Route path="/tools/image-collage" element={<ImageCollagePage />} />
        <Route path="/tools/html-to-pdf" element={<HtmlToPdfPage />} />
        <Route path="/tools/markdown-to-pdf" element={<MarkdownToPdfPage />} />
        <Route path="/tools/coordinate-converter" element={<CoordinateConverterPage />} />
        <Route path="/tools/distance-measurement" element={<DistanceMeasurementPage />} />
        <Route path="/tools/map-annotation" element={<MapAnnotationPage />} />
        <Route path="/tools/geocoding" element={<GeocodingPage />} />
        <Route path="/tools/reverse-geocoding" element={<ReverseGeocodingPage />} />
        <Route path="/tools/map-screenshot" element={<MapScreenshotPage />} />
        <Route path="/tools/geofence" element={<GeofencePage />} />
        <Route path="/tools/route-planner" element={<RoutePlannerPage />} />
        <Route path="/tools/heatmap" element={<HeatmapPage />} />
        <Route path="/tools/csv-viewer" element={<CsvViewerPage />} />
        <Route path="/tools/text-diff" element={<TextDiffPage />} />
      </Routes>
    </BrowserRouter>
    </NotificationProvider>
  )
}
