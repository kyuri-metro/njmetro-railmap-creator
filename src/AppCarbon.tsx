import {
  createContext,
  memo,
  startTransition,
  useCallback,
  useContext,
  useDeferredValue,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import {
  Button,
  Checkbox,
  CheckboxGroup,
  Column,
  ComboBox,
  ComposedModal,
  DataTable,
  Dropdown,
  FormGroup,
  FormLabel,
  Grid,
  Header,
  HeaderGlobalBar,
  IconButton,
  IconTab,
  InlineNotification,
  SkeletonPlaceholder,
  SkeletonText,
  ToastNotification,
  Layer,
  Link,
  Menu,
  MenuItem,
  MenuItemDivider,
  MenuItemRadioGroup,
  MenuButton,
  MenuItemSelectable,
  ModalBody,
  ModalFooter,
  ModalHeader,
  Slider,
  Stack,
  Table,
  TableBatchAction,
  TableBatchActions,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
  TableSelectAll,
  TableSelectRow,
  TableToolbar,
  Tag,
  Tile,
  TabList,
  TabPanel,
  TabPanels,
  Tabs,
  TextInput,
  Toggletip,
  ToggletipButton,
  ToggletipContent,
} from '@carbon/react';
import {
  Add,
  View,
  ArrowsVertical,
  Asleep,
  Close,
  Copy,
  DocumentAdd,
  Edit,
  FolderOpen,
  List,
  SettingsAdjust,
  Information,
  Light,
  OverflowMenuVertical,
  Paste,
  Printer,
  Redo,
  Save,
  Screen,
  Settings,
  TextFont,
  TrashCan,
  Undo,
  WarningAltFilled,
} from '@carbon/icons-react';
import packageJson from '../package.json';
import { AboutModal, SidePanel } from '@carbon/ibm-products';
import { Group, Panel, Separator, useDefaultLayout } from 'react-resizable-panels';
import { writeAppPreferences } from './appPreferences';
import { selectAutoFillNjmetroLineColor, setAutoFillNjmetroLineColor } from './features/preferencesSlice';
import {
  DEFAULT_EXPORT_HEIGHT,
  downloadBadgeRaster,
  downloadBadgeSvg,
  exportSvgToRasterBlob,
  triggerBlobDownload,
  webpRasterExportSupported,
  type BadgeRasterFormat,
} from './badgeExport';
import { builtinJianbanLineIds } from './builtinJianbanLineStations';
import { builtinOpenedLineIds } from './builtinOpenedLineStations';
import { builtinOpenedYamlPresets, resolveOpenedYamlPresetSwatch } from './builtinOpenedYamlPresets';
import { CurrentStationBadge } from './components/CurrentStationBadge';
import { DirectionBadge } from './components/DirectionBadge';
import { RouteBadge } from './components/RouteBadge';
import {
  SVG_LAYOUT_DIAGNOSTIC_EVENT,
  type SvgLayoutDiagnostic,
} from './components/svgPositioning';
import { KYURI_METRO_STUDIO_IFRAME_ORIGIN } from './config/kyuriMetroStudioIframe';
import { getDebugCase } from './debugCases';
import { KYURI_RMG_IFRAME_ORIGIN } from './config/kyuriRmgIframe';
import type { BuiltinStationNetwork } from './features/builtinStationNetwork';
import {
  deleteStation,
  insertStation,
  resolvePreferredCurrentStationId,
  restoreGeneratorState,
  reverseStnList,
  setCurrentStation,
  setDirection,
  setFlipFirstStationVertical,
  setIdColor,
  setIdTextColor,
  setShowStationTypeIcons,
  setThroughIconHeight,
  setThroughRunning,
  setTrainType,
  setUseCapsuleTransferMarkers,
  updateStation,
  type GeneratorState,
  type StationItem,
  type StationType,
  type TransferLine,
} from './features/generatorSlice';
import { DEFAULT_THROUGH_ICON_HEIGHT } from './routeBadgeLayout';
import {
  backupPersistedWorkspaceRaw,
  parsePersistedWorkspace,
  readPersistedWorkspace,
  writePersistedWorkspace,
} from './features/workspacePersistence';
import { readLegacyAutosave } from './features/legacyAutosave';
import {
  selectCurrentStationId,
  selectDirection,
  selectFlipFirstStationVertical,
  selectIdColor,
  selectIdTextColor,
  selectShowStationTypeIcons,
  selectStations,
  selectThroughIconHeight,
  selectThroughRunning,
  selectTrainType,
  selectUseCapsuleTransferMarkers,
} from './features/generatorSelectors';
import { detectTargetFonts, targetFontSignatures, type DetectableFontFamily, type FontDetectionResult } from './fontSignature';
import { useAppDispatch, useAppSelector, selectCanRedo, selectCanUndo, selectGeneratorPresent } from './hooks';
import { GeneratorDraftsProvider, useGeneratorDraftSync, useGeneratorDraftValues } from './hooks/useGeneratorDraftsContext';
import { useGeneratorWorkspaceActions } from './hooks/useGeneratorWorkspaceActions';
import { useStationInsertion } from './hooks/useStationInsertion';
import { useIframeToolMessages } from './hooks/useIframeToolMessages';
import { useLineThemePalette } from './hooks/useLineThemePalette';
import { usePreviewLoadingOverlay } from './hooks/usePreviewLoadingOverlay';
import type { ThemeMode } from './hooks/useThemeMode';
import { resolveJianbanLineBackgroundColor } from './jianbanLineColors';
import { KYURI_METRO_STUDIO_CHILD_SOURCE } from './kyuriMetroStudioProtocol';
import { KYURI_RMG_CHILD_SOURCE, KYURI_RMG_PARENT_SOURCE } from './kyuriRmgProtocol';
import { getNjmetroLineBackgroundColor, getNjmetroLineForegroundColor } from './njmetroLinePalette';
import { normalizeTransferLines } from './normalizeTransfer';
import { OVERLAY_IDS } from './overlay/overlayIds';
import { serializeRailmapYaml } from './stationListYaml';
import { TRAIN_TYPE_OPTIONS } from './trainTypeLayout';
import { SketchPicker } from 'react-color';
import {
  FloatingPortal,
  autoUpdate,
  flip,
  offset,
  shift,
  useDismiss,
  useFloating,
  useInteractions,
} from '@floating-ui/react';
import { validateThroughRunning, type ThroughRunningConfig, type ThroughRunningSegment } from './throughRunning';
import { store, UndoActionCreators } from './store';

/**
 * 与旧 `FillStationsByLineMenu` 的公开联合类型一致。
 * Carbon 入口不再 import 该组件（它依赖旧的 FloatingMenu）；类型已移到 features。
 */
const docsReferenceUrl = 'https://github.com/kyuri-metro/njmetro-railmap-creator/tree/main/docs';
const appVersion = packageJson.version;

/** 关闭动画结束后的补偿时长：Carbon 没有 `onExited`，用它模拟“卸载后清空状态”。 */
const CARBON_DIALOG_EXIT_MS = 320;

const fallbackFontDetectionResults: FontDetectionResult[] = Object.entries(targetFontSignatures).map(
  ([fontFamily, expectedWidths]) => ({
    fontFamily: fontFamily as FontDetectionResult['fontFamily'],
    widths: null,
    expectedWidths,
    detected: false,
  }),
);

const sanitizeTransfer = (value: TransferLine[]): TransferLine[] =>
  normalizeTransferLines(value, { fallbackColor: '#8c989f' });


type FontDetectionState = 'idle' | 'checking' | 'done';

const FONT_TILE_TITLES: Record<DetectableFontFamily, string> = {
  'Microsoft YaHei': '微软雅黑',
  'FZHei-B01': '方正黑体',
};

const getFontStatusLabel = (detectionState: FontDetectionState, detected: boolean) => {
  if (detectionState !== 'done') {
    return '正在检测';
  }

  return detected ? '已检测到' : '未检测到';
};

const isEditingTextTarget = (target: EventTarget | null) => {
  if (!(target instanceof HTMLElement)) {
    return false;
  }

  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement ||
    target.isContentEditable
  );
};

/* -------------------------------------------------------------------------------------------------
 * 弹层适配层
 * ----------------------------------------------------------------------------------------------- */

type CarbonDialogProps = Readonly<{
  id: string;
  open: boolean;
  title: string;
  label?: string;
  onClose: () => void;
  onExited?: () => void;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
  containerClassName?: string;
  selectorPrimaryFocus?: string;
  preventCloseOnClickOutside?: boolean;
  hasScrollingContent?: boolean;
  /** 头部关闭按钮的可访问名（默认「关闭」）。 */
  closeIconDescription?: string;
  children: ReactNode;
  footer?: ReactNode;
}>;

/**
 * Carbon 弹层适配层（不依赖任何 overlay 栈）：
 * - Esc、焦点陷阱、body 滚动锁由 Carbon `ComposedModal` 负责；
 * - **不集成浏览器 history**：按 2026-11-17 的决定放弃“返回键关闭弹层”，
 *   关闭只走 Esc / 关闭按钮 / 操作按钮；返回键会走浏览器自身历史；
 * - 用一次性 `setTimeout` 模拟 `onExited`（Carbon 无该回调），供“关闭后清空 modalState”使用；
 * - `initialFocusRef` 语义改为 Carbon 的 `selectorPrimaryFocus`（目标元素加 `data-modal-primary-focus`）。
 */
const CarbonDialog = ({
  id,
  open,
  title,
  label,
  onClose,
  onExited,
  size = 'sm',
  className,
  containerClassName,
  selectorPrimaryFocus,
  preventCloseOnClickOutside,
  hasScrollingContent,
  closeIconDescription,
  children,
  footer,
}: CarbonDialogProps) => {
  const onExitedRef = useRef(onExited);
  const wasOpenRef = useRef(open);
  const exitTimerRef = useRef(0);

  onExitedRef.current = onExited;

  useEffect(() => {
    if (open) {
      wasOpenRef.current = true;
      window.clearTimeout(exitTimerRef.current);
      return;
    }

    if (!wasOpenRef.current) {
      return;
    }

    wasOpenRef.current = false;
    exitTimerRef.current = window.setTimeout(() => {
      onExitedRef.current?.();
    }, CARBON_DIALOG_EXIT_MS);

    return () => window.clearTimeout(exitTimerRef.current);
  }, [open]);

  return (
    <ComposedModal
      id={id}
      open={open}
      onClose={() => onClose()}
      size={size}
      className={['carbon-dialog', className].filter(Boolean).join(' ')}
      containerClassName={['carbon-dialog__container', containerClassName].filter(Boolean).join(' ')}
      selectorPrimaryFocus={selectorPrimaryFocus}
      preventCloseOnClickOutside={preventCloseOnClickOutside}
    >
      <ModalHeader title={title} label={label} iconDescription={closeIconDescription ?? '关闭'} />
      <ModalBody hasScrollingContent={hasScrollingContent}>{children}</ModalBody>
      {footer ? <ModalFooter>{footer}</ModalFooter> : null}
    </ComposedModal>
  );
};

type CarbonConfirmDialogProps = Readonly<{
  id: string;
  open: boolean;
  title: string;
  children: ReactNode;
  cancelText?: string;
  confirmText: string;
  danger?: boolean;
  confirmDisabled?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}>;

const CarbonConfirmDialog = ({
  id,
  open,
  title,
  children,
  cancelText = '取消',
  confirmText,
  danger,
  confirmDisabled,
  onCancel,
  onConfirm,
}: CarbonConfirmDialogProps) => (
  <CarbonDialog
    id={id}
    open={open}
    title={title}
    onClose={onCancel}
    footer={
      <>
        {cancelText ? (
          <Button kind="secondary" onClick={onCancel}>
            {cancelText}
          </Button>
        ) : null}
        <Button
          kind={danger ? 'danger' : 'primary'}
          disabled={confirmDisabled}
          data-modal-primary-focus
          onClick={onConfirm}
        >
          {confirmText}
        </Button>
      </>
    }
  >
    <p className="carbon-dialog__body-text">{children}</p>
  </CarbonDialog>
);

/* -------------------------------------------------------------------------------------------------
 * 字体检测（§8.4：无翻转，三项信息默认同时可见）
 * ----------------------------------------------------------------------------------------------- */

type FontDetectionListProps = Readonly<{
  results: FontDetectionResult[];
  detectionState: FontDetectionState;
}>;

const FontDetectionList = ({ results, detectionState }: FontDetectionListProps) => (
  <div
    className="carbon-font-detection-list"
    role="list"
    aria-label="字体检测结果"
    aria-live="polite"
    aria-busy={detectionState !== 'done'}
  >
    {results.map((result) => {
      const title = FONT_TILE_TITLES[result.fontFamily];
      const statusLabel = getFontStatusLabel(detectionState, result.detected);
      const tagType = detectionState !== 'done' ? 'gray' : result.detected ? 'green' : 'red';

      return (
        <Tile
          key={result.fontFamily}
          className="carbon-font-detection-card"
          role="listitem"
          aria-label={`${title}（${result.fontFamily}）：${statusLabel}`}
        >
          <div className="carbon-font-detection-card__row">
            <div className="carbon-font-detection-card__text">
              <p className="carbon-font-detection-card__title cds--type-heading-compact-01">
                {title}
              </p>
              <p className="carbon-font-detection-card__family cds--type-helper-text-01">
                {result.fontFamily}
              </p>
            </div>
            <Tag type={tagType} size="sm">
              {statusLabel}
            </Tag>
          </div>
        </Tile>
      );
    })}
  </div>
);

/* -------------------------------------------------------------------------------------------------
 * 顶栏（T01–T16）
 * ----------------------------------------------------------------------------------------------- */

type CarbonTopbarProps = Readonly<{
  canUndo: boolean;
  canRedo: boolean;
  themeMode: ThemeMode;
  onUndo: () => void;
  onRedo: () => void;
  onNew: () => void;
  onDownloadYaml: () => void;
  onYamlFileChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onOpenRmgImport: () => void;
  onOpenRmgExport: () => void;
  onOpenMetroStudioImport: () => void;
  onFillStations: (network: BuiltinStationNetwork, lineId: string) => void;
  onOpenAbout: () => void;
  onOpenLegacyAutosave: () => void;
  onToggleTheme: () => void;
}>;

const CarbonTopbar = ({
  canUndo,
  canRedo,
  themeMode,
  onUndo,
  onRedo,
  onNew,
  onDownloadYaml,
  onYamlFileChange,
  onOpenRmgImport,
  onOpenRmgExport,
  onOpenMetroStudioImport,
  onFillStations,
  onOpenAbout,
  onOpenLegacyAutosave,
  onToggleTheme,
}: CarbonTopbarProps) => {
  const dispatch = useAppDispatch();
  const { results: fontDetectionResults, state: fontDetectionState } = useFontStatus();
  const yamlFileInputRef = useRef<HTMLInputElement>(null);
  const importAnchorRef = useRef<HTMLDivElement>(null);
  const exportAnchorRef = useRef<HTMLDivElement>(null);
  const settingsAnchorRef = useRef<HTMLDivElement>(null);
  const [importMenuPosition, setImportMenuPosition] = useState<{ x: number; y: number } | null>(null);
  const [exportMenuPosition, setExportMenuPosition] = useState<{ x: number; y: number } | null>(null);
  const [isImportMenuOpen, setIsImportMenuOpen] = useState(false);
  const [isExportMenuOpen, setIsExportMenuOpen] = useState(false);
  const [isSettingsMenuOpen, setIsSettingsMenuOpen] = useState(false);
  const [settingsMenuPosition, setSettingsMenuPosition] = useState<{ x: number; y: number } | null>(null);
  const [isMobileSettingsPageOpen, setIsMobileSettingsPageOpen] = useState(false);
  const autoFillNjmetroLineColor = useAppSelector(selectAutoFillNjmetroLineColor);
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);
  const fontWarning =
    fontDetectionState === 'done' && fontDetectionResults.some((result) => !result.detected);
  const fontStatusLabel =
    fontDetectionState !== 'done'
      ? '字体检测：检测中'
      : fontWarning
        ? '字体检测：有异常'
        : '字体检测：正常';

  // 跨断点收敛：>768px 时“更多”面板自动关闭（T15）。
  useEffect(() => {
    const mediaQuery = window.matchMedia('(max-width: 768px)');

    const onLayoutChange = () => {
      if (!mediaQuery.matches) {
        setIsMoreMenuOpen(false);
        setIsImportMenuOpen(false);
        setIsExportMenuOpen(false);
      }
    };

    onLayoutChange();
    mediaQuery.addEventListener('change', onLayoutChange);
    return () => mediaQuery.removeEventListener('change', onLayoutChange);
  }, []);

  const openAnchoredMenu = (
    anchor: HTMLElement | null,
    setPosition: (position: { x: number; y: number } | null) => void,
    setOpen: (open: boolean) => void,
  ) => {
    const rect = anchor?.getBoundingClientRect();
    setPosition(rect ? { x: Math.round(rect.left), y: Math.round(rect.bottom + 4) } : null);
    setOpen(true);
  };

  const setAutoFillPreference = (checked: boolean) => {
    dispatch(setAutoFillNjmetroLineColor(checked));
  };

  const triggerYamlFileInput = () => {
    setIsImportMenuOpen(false);
    yamlFileInputRef.current?.click();
  };

  const runMoreAction = (action: () => void) => {
    setIsMoreMenuOpen(false);
    action();
  };

  return (
    <>
      <Header className="carbon-topbar" aria-label="应用顶栏">
        <div className="carbon-topbar__brand">
          <h1 className="carbon-topbar__title cds--type-heading-compact-01">
            <span className="carbon-topbar__title-text">南京地铁屏蔽门吊板生成器</span>
            <span className="carbon-visually-hidden">（Beta 测试版）</span>
          </h1>
          <span className="carbon-topbar__beta" aria-hidden="true">
            Beta
          </span>
        </div>

        <div className="carbon-topbar__files carbon-topbar__desktop-only" role="group" aria-label="文件">
          <IconButton label="新建" kind="ghost" size="sm" align="bottom" onClick={onNew}>
            <DocumentAdd size={20} />
          </IconButton>

          <div className="carbon-topbar__menu-anchor" ref={importAnchorRef}>
            <IconButton
              label="导入"
              kind="ghost"
              size="sm"
              align="bottom"
              aria-haspopup="menu"
              aria-expanded={isImportMenuOpen}
              onClick={() =>
                isImportMenuOpen
                  ? setIsImportMenuOpen(false)
                  : openAnchoredMenu(importAnchorRef.current, setImportMenuPosition, setIsImportMenuOpen)
              }
            >
              <FolderOpen size={20} />
            </IconButton>
            <Menu
              open={isImportMenuOpen}
              x={importMenuPosition?.x ?? 0}
              y={importMenuPosition?.y ?? 0}
              onClose={() => setIsImportMenuOpen(false)}
              label="导入线路数据"
              menuAlignment="bottom-start"
            >
              <MenuItem label="从 YAML 文件导入…" onClick={triggerYamlFileInput} />
              <MenuItem
                label="导入 RMG JSON 存档"
                disabled={!KYURI_RMG_IFRAME_ORIGIN}
                title={!KYURI_RMG_IFRAME_ORIGIN ? 'RMG 转换窗口未配置，无法使用此选项' : undefined}
                onClick={() => {
                  setIsImportMenuOpen(false);
                  onOpenRmgImport();
                }}
              />
              <MenuItem
                label="导入 Metro Studio 工程"
                disabled={!KYURI_METRO_STUDIO_IFRAME_ORIGIN}
                title={
                  !KYURI_METRO_STUDIO_IFRAME_ORIGIN ? 'Metro Studio 转换窗口未配置，无法使用此选项' : undefined
                }
                onClick={() => {
                  setIsImportMenuOpen(false);
                  onOpenMetroStudioImport();
                }}
              />
            </Menu>
          </div>

          <div className="carbon-topbar__menu-anchor" ref={exportAnchorRef}>
            <IconButton
              label="导出"
              kind="ghost"
              size="sm"
              align="bottom"
              aria-haspopup="menu"
              aria-expanded={isExportMenuOpen}
              onClick={() =>
                isExportMenuOpen
                  ? setIsExportMenuOpen(false)
                  : openAnchoredMenu(exportAnchorRef.current, setExportMenuPosition, setIsExportMenuOpen)
              }
            >
              <Save size={20} />
            </IconButton>
            <Menu
              open={isExportMenuOpen}
              x={exportMenuPosition?.x ?? 0}
              y={exportMenuPosition?.y ?? 0}
              onClose={() => setIsExportMenuOpen(false)}
              label="导出线路数据"
              menuAlignment="bottom-start"
            >
              <MenuItem
                label="下载 YAML"
                onClick={() => {
                  setIsExportMenuOpen(false);
                  onDownloadYaml();
                }}
              />
              <MenuItem
                label="导出 RMG JSON 存档"
                disabled={!KYURI_RMG_IFRAME_ORIGIN}
                title={!KYURI_RMG_IFRAME_ORIGIN ? 'RMG 转换窗口未配置，无法使用此选项' : undefined}
                onClick={() => {
                  setIsExportMenuOpen(false);
                  onOpenRmgExport();
                }}
              />
            </Menu>
          </div>
        </div>

        <hr className="carbon-topbar__divider carbon-topbar__desktop-only" aria-hidden="true" />

        <div className="carbon-topbar__group">
          <IconButton label="撤销" kind="ghost" size="sm" align="bottom" disabled={!canUndo} onClick={onUndo}>
            <Undo size={20} />
          </IconButton>
          <IconButton label="重做" kind="ghost" size="sm" align="bottom" disabled={!canRedo} onClick={onRedo}>
            <Redo size={20} />
          </IconButton>
        </div>
        <CarbonLineSearch onFill={onFillStations} className="carbon-topbar__line-search" />

        <input
          ref={yamlFileInputRef}
          type="file"
          accept=".yml,.yaml,.nanjing-railmap.yaml,text/yaml,application/yaml"
          className="carbon-visually-hidden"
          onChange={onYamlFileChange}
          tabIndex={-1}
        />

        <HeaderGlobalBar className="carbon-topbar__actions">
          <Toggletip
            align="bottom-end"
            highContrast={false}
            dropShadow
            className="carbon-font-toggletip"
          >
            <ToggletipButton
              label={fontStatusLabel}
              className={`carbon-topbar__font-status${fontWarning ? ' carbon-topbar__font-status--warning' : ''}`}
            >
              {fontWarning ? <WarningAltFilled size={20} /> : <TextFont size={20} />}
            </ToggletipButton>
            <ToggletipContent className="carbon-font-toggletip__content">
              <Stack gap={5}>
                <Stack gap={2}>
                  <p className="carbon-font-toggletip__title cds--type-heading-compact-02">
                    字体检测
                  </p>
                  <p className="carbon-font-toggletip__hint cds--type-helper-text-01">
                    缺失字体时，预览与导出可能发生字体回退。
                  </p>
                </Stack>
                <FontDetectionList
                  results={fontDetectionResults}
                  detectionState={fontDetectionState}
                />
              </Stack>
            </ToggletipContent>
          </Toggletip>
          <div className="carbon-topbar__desktop-only carbon-topbar__group">
            <div className="carbon-topbar__menu-anchor" ref={settingsAnchorRef}>
              <IconButton
                label="设置"
                kind="ghost"
                size="sm"
                align="bottom-end"
                aria-haspopup="menu"
                aria-expanded={isSettingsMenuOpen}
                onClick={() => {
                  if (isSettingsMenuOpen) {
                    setIsSettingsMenuOpen(false);
                    return;
                  }


                  const rect = settingsAnchorRef.current?.getBoundingClientRect();
                  setSettingsMenuPosition(
                    rect
                      ? { x: Math.max(8, Math.round(rect.right - 320)), y: Math.round(rect.bottom + 4) }
                      : null,
                  );
                  setIsSettingsMenuOpen(true);
                }}
              >
                <Settings size={20} />
              </IconButton>
              <Menu
                open={isSettingsMenuOpen}
                x={settingsMenuPosition?.x ?? 0}
                y={settingsMenuPosition?.y ?? 0}
                onClose={() => setIsSettingsMenuOpen(false)}
                label="设置"
                menuAlignment="bottom-start"
                className="carbon-settings-menu"
              >
                <MenuItemSelectable
                  label="输入线路号后自动填充南京地铁线路色"
                  selected={autoFillNjmetroLineColor}
                  onChange={setAutoFillPreference}
                />
                <MenuItem
                  label="下载旧版自动保存存档"
                  onClick={() => {
                    setIsSettingsMenuOpen(false);
                    onOpenLegacyAutosave();
                  }}
                />
              </Menu>
            </div>
            <IconButton label="关于本生成器" kind="ghost" size="sm" align="bottom-end" onClick={onOpenAbout}>
              <Information size={20} />
            </IconButton>
          </div>
          <IconButton
            label={themeMode === 'dark' ? '切换到浅色模式' : '切换到深色模式'}
            kind="ghost"
            size="sm"
            align="bottom-end"
            onClick={onToggleTheme}
          >
            {themeMode === 'dark' ? <Light size={20} /> : <Asleep size={20} />}
          </IconButton>
          <IconButton
            label="更多"
            kind="ghost"
            size="sm"
            align="bottom-end"
            className="carbon-topbar__mobile-only"
            aria-haspopup="dialog"
            aria-expanded={isMoreMenuOpen}
            onClick={() => {

              setIsMoreMenuOpen(true);
            }}
          >
            <OverflowMenuVertical size={20} />
          </IconButton>

        </HeaderGlobalBar>
      </Header>

      <SidePanel
        id={OVERLAY_IDS.topbarMoreMenu}
        open={isMoreMenuOpen}
        title="更多"
        size="sm"
        placement="right"
        includeOverlay
        closeIconDescription="关闭更多"
        selectorPrimaryFocus=".carbon-more-menu__item"
        onRequestClose={() => setIsMoreMenuOpen(false)}
      >
        <nav className="carbon-more-menu" aria-label="顶栏更多">
          <Button kind="ghost" className="carbon-more-menu__item" onClick={() => runMoreAction(onNew)}>
            新建
          </Button>

          <p className="carbon-more-menu__heading">导入</p>
          <Button kind="ghost" className="carbon-more-menu__item" onClick={() => runMoreAction(triggerYamlFileInput)}>
            从 YAML 文件导入…
          </Button>
          <Button
            kind="ghost"
            className="carbon-more-menu__item"
            disabled={!KYURI_RMG_IFRAME_ORIGIN}
            title={!KYURI_RMG_IFRAME_ORIGIN ? 'RMG 转换窗口未配置，无法使用此选项' : undefined}
            onClick={() => runMoreAction(onOpenRmgImport)}
          >
            导入 RMG JSON 存档
          </Button>
          <Button
            kind="ghost"
            className="carbon-more-menu__item"
            disabled={!KYURI_METRO_STUDIO_IFRAME_ORIGIN}
            title={
              !KYURI_METRO_STUDIO_IFRAME_ORIGIN ? 'Metro Studio 转换窗口未配置，无法使用此选项' : undefined
            }
            onClick={() => runMoreAction(onOpenMetroStudioImport)}
          >
            导入 Metro Studio 工程
          </Button>

          <p className="carbon-more-menu__heading">导出</p>
          <Button kind="ghost" className="carbon-more-menu__item" onClick={() => runMoreAction(onDownloadYaml)}>
            下载 YAML
          </Button>
          <Button
            kind="ghost"
            className="carbon-more-menu__item"
            disabled={!KYURI_RMG_IFRAME_ORIGIN}
            title={!KYURI_RMG_IFRAME_ORIGIN ? 'RMG 转换窗口未配置，无法使用此选项' : undefined}
            onClick={() => runMoreAction(onOpenRmgExport)}
          >
            导出 RMG JSON 存档
          </Button>

          <hr className="carbon-more-menu__rule" />

          <Button
            kind="ghost"
            className="carbon-more-menu__item"
            onClick={() => runMoreAction(() => setIsMobileSettingsPageOpen(true))}
          >
            设置
          </Button>
          <Button kind="ghost" className="carbon-more-menu__item" onClick={() => runMoreAction(onOpenAbout)}>
            关于
          </Button>
        </nav>
      </SidePanel>
      <SidePanel
        id="mobile-settings-panel"
        open={isMobileSettingsPageOpen}
        title="设置"
        size="sm"
        placement="right"
        includeOverlay
        closeIconDescription="关闭设置"
        selectorPrimaryFocus=".carbon-mobile-settings__item"
        onRequestClose={() => setIsMobileSettingsPageOpen(false)}
      >
        <div className="carbon-mobile-settings">
          <Checkbox
            id="mobile-auto-fill-line-color"
            className="carbon-mobile-settings__item"
            labelText="输入线路号后自动填充南京地铁线路色"
            checked={autoFillNjmetroLineColor}
            onChange={(_event, { checked }) => setAutoFillPreference(checked)}
          />
          <Button
            className="carbon-mobile-settings__item"
            kind="tertiary"
            size="sm"
            onClick={() => {
              setIsMobileSettingsPageOpen(false);
              onOpenLegacyAutosave();
            }}
          >
            下载旧版自动保存存档
          </Button>
        </div>
      </SidePanel>
    </>
  );
};

/* -------------------------------------------------------------------------------------------------
 * 说明 / 待办（S01–S03）
 * ----------------------------------------------------------------------------------------------- */

export type AppCarbonProps = Readonly<{
  themeMode: ThemeMode;
  onToggleTheme: () => void;
}>;

/* -------------------------------------------------------------------------------------------------
 * 生成设置（G01–G11）
 * ----------------------------------------------------------------------------------------------- */

type LineColorFieldProps = Readonly<{
  id: string;
  label: string;
  value: string;
  onCommit: (value: string) => void;
}>;

const normalizeHexColor = (value: string, fallback = '#000000') =>
  /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;

const RECENT_COLORS_KEY = 'njmetro-recent-colors';
const DEFAULT_COLOR_PRESETS = [
  '#da1e28',
  '#ff832b',
  '#f1c21b',
  '#24a148',
  '#009d9a',
  '#0f62fe',
  '#8a3ffc',
  '#8d8d8d',
  '#161616',
  '#ffffff',
];

const readRecentColors = (): string[] => {
  try {
    const raw = window.localStorage.getItem(RECENT_COLORS_KEY);
    if (!raw) {
      return [];
    }
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((value): value is string => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)).slice(0, 8)
      : [];
  } catch {
    return [];
  }
};

const rememberRecentColor = (color: string) => {
  try {
    const next = [color, ...readRecentColors().filter((value) => value.toLowerCase() !== color.toLowerCase())].slice(0, 8);
    window.localStorage.setItem(RECENT_COLORS_KEY, JSON.stringify(next));
  } catch {
    // localStorage 不可用时忽略；颜色选择本身仍然有效。
  }
};

const ColorPickerField = ({ id, label, value, onCommit }: LineColorFieldProps) => {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value);
  const [recentColors, setRecentColors] = useState<string[]>(() => readRecentColors());

  useEffect(() => {
    setDraft(value);
  }, [value]);

  useEffect(() => {
    if (open) {
      setRecentColors(readRecentColors());
    }
  }, [open]);

  const commit = (next: string) => {
    if (/^#[0-9a-f]{6}$/i.test(next)) {
      rememberRecentColor(next);
      setRecentColors(readRecentColors());

      if (next.toLowerCase() !== value.toLowerCase()) {
        startTransition(() => {
          onCommit(next);
        });
      }
    }
  };

  const presetColors = Array.from(
    new Set([...recentColors, ...DEFAULT_COLOR_PRESETS].map((color) => color.toLowerCase())),
  );

  const closePicker = () => {
    setOpen(false);
    commit(draft);
  };

  const { refs, floatingStyles, context } = useFloating({
    open,
    onOpenChange: (nextOpen) => {
      if (!nextOpen) {
        commit(draft);
      }
      setOpen(nextOpen);
    },
    placement: 'bottom-start',
    strategy: 'fixed',
    middleware: [offset(8), flip({ padding: 16 }), shift({ padding: 16 })],
    whileElementsMounted: autoUpdate,
  });
  const dismiss = useDismiss(context);
  const { getFloatingProps } = useInteractions([dismiss]);

  return (
    <Stack gap={3}>
      <FormLabel id={`${id}-label`}>{label}</FormLabel>
      <button
        ref={refs.setReference}
        type="button"
        className="carbon-color-trigger"
        aria-label={label}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((current) => !current)}
      >
        <span
          className="carbon-color-trigger__swatch"
          style={{ backgroundColor: normalizeHexColor(draft) }}
          aria-hidden="true"
        />
        <span>{draft.toUpperCase()}</span>
      </button>
      {open ? (
        <FloatingPortal>
          <div
            ref={refs.setFloating}
            style={{ ...floatingStyles, zIndex: 10000 }}
            className="cds--popover-content carbon-color-popover"
            role="dialog"
            aria-label={`${label}颜色选择器`}
            {...getFloatingProps()}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 'var(--cds-spacing-03)',
              }}
            >
              <span className="cds--label">颜色</span>
              <IconButton
                label="关闭颜色选择器"
                kind="ghost"
                size="sm"
                align="top-end"
                onClick={closePicker}
              >
                <Close />
              </IconButton>
            </div>
            <SketchPicker
              color={normalizeHexColor(draft)}
              disableAlpha
              presetColors={presetColors}
              onChange={(color) => setDraft(color.hex)}
              onChangeComplete={(color) => commit(color.hex)}
            />
          </div>
        </FloatingPortal>
      ) : null}
    </Stack>
  );
};


type LineColorPairProps = Readonly<{
  colorId: string;
  textColorId: string;
  color: string;
  textColor: string;
  onColorCommit: (value: string) => void;
  onTextColorCommit: (value: string) => void;
}>;

const LineColorPair = ({
  colorId,
  textColorId,
  color,
  textColor,
  onColorCommit,
  onTextColorCommit,
}: LineColorPairProps) => (
  <div
    className="carbon-color-pair"
    style={{
      display: 'grid',
      gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
      gap: 0,
    }}
  >
    <ColorPickerField id={colorId} label="标识色" value={color} onCommit={onColorCommit} />
    <ColorPickerField id={textColorId} label="字体色" value={textColor} onCommit={onTextColorCommit} />
  </div>
);

const createThroughRunningDraft = (stations: StationItem[]): ThroughRunningConfig => {
  const mid = stations[Math.floor(stations.length / 2)];

  return {
    segments: [{ lineId: '6' }, { lineId: 'S1' }],
    joinStationIds: [mid?.id ?? stations[1]?.id ?? ''],
  };
};

type CarbonThroughRunningEditorProps = Readonly<{
  stations: StationItem[];
  value: ThroughRunningConfig;
  onCommit: (value: ThroughRunningConfig) => void;
}>;

/**
 * 贯通运营的渐进式内联编辑器（替代原弹层）：
 * - 勾选启用后直接显示在设置区；
 * - 文本输入在 blur 时提交，Select/增删段立即提交；
 * - 非法草稿只显示错误，不写入 Redux（预览保持上一次有效配置）。
 */
const CarbonThroughRunningEditor = ({ stations, value, onCommit }: CarbonThroughRunningEditorProps) => {
  const idBase = useId().replace(/:/g, '');
  const [draft, setDraft] = useState<ThroughRunningConfig>(value);
  const [error, setError] = useState<string | null>(null);
  const draftRef = useRef(draft);

  draftRef.current = draft;

  useEffect(() => {
    setDraft(value);
    setError(null);
  }, [value]);

  const joinCandidates = stations.filter((_, index) => index > 0 && index < stations.length - 1);

  const commit = (next: ThroughRunningConfig) => {
    const message = validateThroughRunning(next, stations);

    if (message !== null) {
      setError(message);
      return;
    }

    setError(null);
    onCommit({
      segments: next.segments.map((segment) => ({ lineId: segment.lineId.trim() })),
      joinStationIds: [...next.joinStationIds],
    });
  };

  const patch = (updater: (current: ThroughRunningConfig) => ThroughRunningConfig, commitNow = false) => {
    const next = updater(draftRef.current);
    draftRef.current = next;
    setDraft(next);

    if (commitNow) {
      commit(next);
    }
  };

  const updateSegmentLineId = (index: number, lineId: string) => {
    patch((current) => ({
      ...current,
      segments: current.segments.map((segment, segmentIndex) =>
        segmentIndex === index ? { lineId } : segment,
      ),
    }));
  };

  const updateJoinId = (index: number, joinStationId: string) => {
    patch(
      (current) => ({
        ...current,
        joinStationIds: current.joinStationIds.map((id, joinIndex) =>
          joinIndex === index ? joinStationId : id,
        ),
      }),
      true,
    );
  };

  const addSegment = () => {
    patch((current) => {
      const joinId = joinCandidates[joinCandidates.length - 1]?.id ?? current.joinStationIds.at(-1) ?? '';

      return {
        segments: [...current.segments, { lineId: '' } satisfies ThroughRunningSegment],
        joinStationIds: [...current.joinStationIds, joinId],
      };
    });
  };

  const removeSegment = (index: number) => {
    patch((current) => {
      if (current.segments.length <= 2 || index !== current.segments.length - 1) {
        return current;
      }

      return {
        segments: current.segments.slice(0, -1),
        joinStationIds: current.joinStationIds.slice(0, -1),
      };
    }, true);
  };

  return (
    <Stack gap={5}>
      <p className="carbon-through-hint cds--type-body-compact-01">按站序从首站到末站排列各段；相邻段之间选择接续站。</p>

      {draft.segments.map((segment, index) => {
        const segmentFieldId = `${idBase}-segment-${index}`;
        const joinFieldId = `${idBase}-join-${index}`;

        return (
          <Tile key={`segment-${index}`} className="carbon-segment-card">
            <Layer>
            <Grid narrow style={{ paddingInline: 0, rowGap: 'var(--cds-spacing-05)' }}>
              <Column sm={4} md={8} lg={8}>
                <TextInput
                  id={segmentFieldId}
                  labelText={`第 ${index + 1} 段线路编号`}
                  value={segment.lineId}
                  autoComplete="off"
                  spellCheck={false}
                  onChange={(event) => updateSegmentLineId(index, event.target.value)}
                  onBlur={() => commit(draftRef.current)}
                />
              </Column>

              {draft.segments.length > 2 && index === draft.segments.length - 1 ? (
                <Column sm={4} md={8} lg={8} className="carbon-segment-action">
                  <Button
                    kind="danger--tertiary"
                    size="md"
                    renderIcon={TrashCan}
                    onClick={() => removeSegment(index)}
                  >
                    删除此段
                  </Button>
                </Column>
              ) : null}

              {index < draft.joinStationIds.length ? (
                <Column sm={4} md={8} lg={8}>
                  <ComboBox
                    id={joinFieldId}
                    titleText={`接续站（段 ${index + 1} 与段 ${index + 2}）`}
                    placeholder="搜索接续站"
                    autoAlign
                    items={joinCandidates}
                    itemToString={(station) =>
                      station ? `${station.chName} (${station.id})` : ''
                    }
                    selectedItem={
                      joinCandidates.find((station) => station.id === draft.joinStationIds[index]) ?? null
                    }
                    onChange={({ selectedItem }) =>
                      updateJoinId(index, selectedItem?.id ?? '')
                    }
                  />
                </Column>
              ) : null}
            </Grid>
            </Layer>
          </Tile>
        );
      })}

      <Stack orientation="horizontal" gap={3}>
        <Button kind="tertiary" size="md" renderIcon={Add} onClick={addSegment}>
          添加一段
        </Button>
      </Stack>

      {error ? (
        <p className="carbon-error-text" role="alert">
          {error}
        </p>
      ) : null}
    </Stack>
  );
};

const formatThroughIconScale = (height: number) => {
  const scale = height / DEFAULT_THROUGH_ICON_HEIGHT;
  return String(Number(scale.toFixed(3)));
};

type ThroughMarkerScaleFieldProps = Readonly<{
  height: number;
  onChange: (height: number) => void;
}>;

const ThroughMarkerScaleField = ({ height, onChange }: ThroughMarkerScaleFieldProps) => {
  const id = `${useId().replace(/:/g, '')}-through-marker-scale`;
  const [draft, setDraft] = useState(formatThroughIconScale(height));

  useEffect(() => {
    setDraft(formatThroughIconScale(height));
  }, [height]);

  const commit = () => {
    const scale = Number.parseFloat(draft.trim());

    if (!Number.isFinite(scale) || scale <= 0) {
      setDraft(formatThroughIconScale(height));
      return;
    }

    onChange(DEFAULT_THROUGH_ICON_HEIGHT * scale);
  };

  return (
      <TextInput
        id={id}
        labelText="接续标志距离系数"
        helperText="1 = 默认距离"
        inputMode="decimal"
        autoComplete="off"
        spellCheck={false}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            commit();
          }
        }}
      />
  );
};

type TotalLengthFieldProps = Readonly<{
  id: string;
  value: number;
  onCommit: (value: string) => void;
}>;

/**
 * 使用 Carbon Slider 自带的数字输入框，滑块和输入框共享 Carbon 内部状态。
 * 交互期间只记录最新值，释放/keyup/失焦时才写回 debounced generator。
 */
const TotalLengthField = ({ id, value, onCommit }: TotalLengthFieldProps) => {
  const latestValueRef = useRef(value);

  useEffect(() => {
    latestValueRef.current = value;
  }, [value]);

  const commit = () => {
    onCommit(String(latestValueRef.current));
  };

  return (
    <div
      className="carbon-total-length-control"
      onKeyUpCapture={commit}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          commit();
        }
      }}
    >
      <Slider
        id={id}
        labelText="运行线总长"
        min={0}
        max={10000}
        step={50}
        value={value}
        onChange={({ value: nextValue }) => {
          latestValueRef.current = nextValue;
        }}
        onRelease={commit}
      />
      <p className="cds--form__helper-text">单位：px</p>
    </div>
  );
};

const CarbonFormSection = ({
  title,
  action,
  children,
}: Readonly<{ title: string; action?: ReactNode; children: ReactNode }>) => (
  <Stack gap={5}>
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 'var(--cds-spacing-03)',
      }}
    >
      <h2 className="cds--type-heading-compact-02" style={{ margin: 0 }}>
        {title}
      </h2>
      {action}
    </div>
    {children}
  </Stack>
);

type CarbonGeneratorSettingsProps = Readonly<{
  exportScaleDraft: string;
  onExportScaleChange: (value: string) => void;
  page: 'line' | 'display';
}>;

const CarbonGeneratorSettings = ({
  exportScaleDraft,
  onExportScaleChange,
  page,
}: CarbonGeneratorSettingsProps) => {
  const { totalLength: totalLengthField, lineId: lineIdField } = useGeneratorDraftValues();
  const dispatch = useAppDispatch();
  const idBase = useId().replace(/:/g, '');
  const stations = useAppSelector(selectStations);
  const idColor = useAppSelector(selectIdColor);
  const idTextColor = useAppSelector(selectIdTextColor);
  const direction = useAppSelector(selectDirection);
  const trainType = useAppSelector(selectTrainType);
  const throughIconHeight = useAppSelector(selectThroughIconHeight);
  const throughRunning = useAppSelector(selectThroughRunning);
  const showStationTypeIcons = useAppSelector(selectShowStationTypeIcons);
  const useCapsuleTransferMarkers = useAppSelector(selectUseCapsuleTransferMarkers);
  const flipFirstStationVertical = useAppSelector(selectFlipFirstStationVertical);
  const canEnableThroughRunning = stations.length >= 3;
  const totalLengthValue = Math.min(
    10000,
    Math.max(0, Number.parseFloat(totalLengthField.draft) || 0),
  );

  const setThroughEnabled = (checked: boolean) => {
    if (!checked) {
      dispatch(setThroughRunning(null));
      return;
    }

    const next = createThroughRunningDraft(stations);

    if (validateThroughRunning(next, stations) !== null) {
      return;
    }

    startTransition(() => {
      dispatch(setThroughRunning(next));
    });
  };

  return (
    <section className="carbon-section carbon-section--form" aria-label="生成设置">
      {page === 'line' ? (
        <Stack gap={7}>
          <CarbonFormSection title="线路信息">
            <FormGroup
              className="carbon-setting-fieldset"
              legendText={<span className="carbon-visually-hidden">线路信息</span>}
            >
              <Grid narrow style={{ paddingInline: 0, rowGap: 'var(--cds-spacing-07)' }}>
                <Column sm={4} md={8} lg={8}>
                  <TextInput
                    id={`${idBase}-line-id`}
                    labelText="线路编号"
                    autoComplete="off"
                    spellCheck={false}
                    value={lineIdField.draft}
                    onChange={(event) => lineIdField.onDraftChange(event.target.value)}
                    onBlur={lineIdField.onBlur}
                  />
                </Column>

                <Column sm={4} md={8} lg={8}>
                  <LineColorPair
                    colorId={`${idBase}-id-color`}
                    textColorId={`${idBase}-id-text-color`}
                    color={idColor}
                    textColor={idTextColor}
                    onColorCommit={(value) => dispatch(setIdColor(value))}
                    onTextColorCommit={(value) => dispatch(setIdTextColor(value))}
                  />
                </Column>
              </Grid>
            </FormGroup>
          </CarbonFormSection>

          <CarbonFormSection title="运营设置">
            <FormGroup
              className="carbon-setting-fieldset"
              legendText={<span className="carbon-visually-hidden">运营设置</span>}
            >
              <Stack gap={5}>
                <Grid narrow style={{ paddingInline: 0, rowGap: 'var(--cds-spacing-07)' }}>
                  <Column sm={4} md={8} lg={8}>
                    <Dropdown
                      id={`${idBase}-direction`}
                      titleText="列车行进方向"
                      label="列车行进方向"
                      items={directionOptions}
                      itemToString={(item) => item?.label ?? ''}
                      selectedItem={
                        directionOptions.find((item) => item.value === direction) ?? null
                      }
                      onChange={({ selectedItem }) => {
                        if (selectedItem) {
                          startTransition(() => {
                            dispatch(setDirection(selectedItem.value));
                          });
                        }
                      }}
                    />
                  </Column>

                  <Column sm={4} md={8} lg={8}>
                    <Stack gap={3}>
                      <h3 className="cds--type-heading-compact-01" style={{ margin: 0 }}>
                        贯通运营
                      </h3>
                      <Checkbox
                        id={`${idBase}-through-enabled`}
                        labelText="启用贯通运营"
                        checked={throughRunning !== null}
                        disabled={!canEnableThroughRunning}
                        onChange={(_event, { checked }) => setThroughEnabled(checked)}
                      />
                      {!canEnableThroughRunning ? (
                        <p className="carbon-hint cds--type-helper-text-01">
                          至少需要三个站点才能启用贯通运营。
                        </p>
                      ) : null}
                    </Stack>
                  </Column>
                </Grid>

                {throughRunning ? (
                  <CarbonThroughRunningEditor
                    stations={stations}
                    value={throughRunning}
                    onCommit={(next) => {
                      startTransition(() => {
                        dispatch(setThroughRunning(next));
                      });
                    }}
                  />
                ) : null}
              </Stack>
            </FormGroup>
          </CarbonFormSection>
        </Stack>
      ) : null}

      {page === 'display' ? (
        <Stack gap={7}>
          <CarbonFormSection title="画布设置">
            <FormGroup
              className="carbon-setting-fieldset"
              legendText={<span className="carbon-visually-hidden">画布设置</span>}
            >
              <Grid narrow style={{ paddingInline: 0, rowGap: 'var(--cds-spacing-07)' }}>
                <Column sm={4} md={8} lg={8}>
                  <TotalLengthField
                    id={`${idBase}-total-length-slider`}
                    value={totalLengthValue}
                    onCommit={(value) => totalLengthField.onDraftChange(value)}
                  />
                </Column>

                <Column sm={4} md={8} lg={8}>
                  <Dropdown
                    id={`${idBase}-train-type`}
                    titleText="吊板车型"
                    label="吊板车型"
                    helperText="影响吊板长度"
                    items={[...TRAIN_TYPE_OPTIONS]}
                    itemToString={(item) => item?.label ?? ''}
                    selectedItem={
                      TRAIN_TYPE_OPTIONS.find((item) => item.value === trainType) ?? null
                    }
                    onChange={({ selectedItem }) => {
                      if (selectedItem) {
                        startTransition(() => {
                          dispatch(setTrainType(selectedItem.value));
                        });
                      }
                    }}
                  />
                </Column>

                {throughRunning ? (
                  <Column sm={4} md={8} lg={8}>
                    <ThroughMarkerScaleField
                      height={throughIconHeight}
                      onChange={(height) => {
                        startTransition(() => {
                          dispatch(setThroughIconHeight(height));
                        });
                      }}
                    />
                  </Column>
                ) : null}
              </Grid>
            </FormGroup>
          </CarbonFormSection>

          <CarbonFormSection title="下载设置">
            <FormGroup
              className="carbon-setting-fieldset"
              legendText={<span className="carbon-visually-hidden">下载设置</span>}
            >
              <Grid narrow style={{ paddingInline: 0, rowGap: 'var(--cds-spacing-07)' }}>
                <Column sm={4} md={8} lg={8}>
                  <ComboBox
                    id={`${idBase}-export-scale`}
                    titleText="下载放大倍数"
                    helperText="原始高度为800，影响下载图片尺寸"
                    placeholder="1"
                    autoAlign
                    allowCustomValue
                    items={exportScaleOptions}
                    selectedItem={exportScaleDraft || null}
                    itemToString={(item) => item ?? ''}
                    onInputChange={(inputValue) => onExportScaleChange(inputValue)}
                    onChange={({ selectedItem, inputValue }) =>
                      onExportScaleChange(inputValue ?? selectedItem ?? '')
                    }
                  />
                </Column>
              </Grid>
            </FormGroup>
          </CarbonFormSection>

          <CarbonFormSection title="显示选项">
            <CheckboxGroup
              className="carbon-setting-fieldset"
              legendText={<span className="carbon-visually-hidden">显示选项</span>}
              orientation="vertical"
            >
              <Checkbox
                id={`${idBase}-show-station-type-icons`}
                labelText="在火车站或机场站名前添加图标"
                helperText="不支持导出 SVG"
                checked={showStationTypeIcons}
                onChange={(_event, { checked }) => {
                  startTransition(() => {
                    dispatch(setShowStationTypeIcons(checked));
                  });
                }}
              />

              <Checkbox
                id={`${idBase}-capsule-transfer`}
                labelText="非当前换乘中间站使用胶囊标记"
                checked={useCapsuleTransferMarkers}
                onChange={(_event, { checked }) => {
                  startTransition(() => {
                    dispatch(setUseCapsuleTransferMarkers(checked));
                  });
                }}
              />

              <Checkbox
                id={`${idBase}-flip-first-station`}
                labelText="反转首站上下"
                checked={flipFirstStationVertical}
                onChange={(_event, { checked }) => {
                  startTransition(() => {
                    dispatch(setFlipFirstStationVertical(checked));
                  });
                }}
              />
            </CheckboxGroup>
          </CarbonFormSection>
        </Stack>
      ) : null}
    </section>
  );
};


/* -------------------------------------------------------------------------------------------------
 * 站点列表（L01–L19）
 * ----------------------------------------------------------------------------------------------- */

type CarbonStationTableProps = Readonly<{
  currentStnId: string;
  stations: StationItem[];
  onAddFirstStation: () => void;
  onBatchDelete: (stationIds: string[]) => void;
  onDuplicateStations: (sources: StationItem[], target: StationItem, position: 'before' | 'after') => void;
  onSetStationType: (station: StationItem, type: StationType) => void;
  onEdit: (station: StationItem) => void;
  onInsertAfter: (station: StationItem) => void;
  onInsertBefore: (station: StationItem) => void;
  onRequestDelete: (station: StationItem) => void;
  onSelect: (stationId: string) => void;
}>;

type StationTableRow = Readonly<{
  id: string;
  chName: string;
  enName: string;
  transfer: TransferLine[];
}>;

/** Carbon DataTable 列；只保留展示与行操作，不启用排序。 */
const stationTableHeaders: { key: string; header: string }[] = [
  { key: 'chName', header: '中文名' },
  { key: 'enName', header: '英文名' },
  { key: 'transfer', header: '换乘线路' },
  { key: 'actions', header: '' },
];

const tableTranslateWithId = (messageId: string) => {
  switch (messageId) {
    case 'carbon.table.all.select':
      return '全选';
    case 'carbon.table.all.unselect':
      return '取消全选';
    case 'carbon.table.row.select':
      return '选择行';
    case 'carbon.table.row.unselect':
      return '取消选择行';
    default:
      return '';
  }
};

const tableBatchTranslateWithId = (
  messageId: string,
  args: { totalSelected?: number; totalCount?: number } = {},
) => {
  const totalSelected = args.totalSelected ?? 0;
  const totalCount = args.totalCount ?? 0;

  switch (messageId) {
    case 'carbon.table.batch.cancel':
      return '取消';
    case 'carbon.table.batch.items.selected':
    case 'carbon.table.batch.item.selected':
      return `已选择 ${totalSelected} 项`;
    case 'carbon.table.batch.selectAll':
      return `全选（${totalCount}）`;
    default:
      return '';
  }
};

const CarbonStationTable = ({
  currentStnId,
  stations,
  onAddFirstStation,
  onBatchDelete,
  onDuplicateStations,
  onEdit,
  onSetStationType,
  onInsertAfter,
  onInsertBefore,
  onRequestDelete,
  onSelect,
}: CarbonStationTableProps) => {
  const stationRows = useMemo<StationTableRow[]>(
    () =>
      stations.map((station) => ({
        id: station.id,
        chName: station.chName,
        enName: station.enName,
        transfer: station.transfer,
      })),
    [stations],
  );
  const stationById = useMemo(() => new Map(stations.map((station) => [station.id, station])), [stations]);
  const copiedStationsRef = useRef<StationItem[]>([]);
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    station: StationItem;
  } | null>(null);

  const closeContextMenu = () => setContextMenu(null);

  return (
    <>
    <DataTable
      rows={stationRows}
      headers={stationTableHeaders}
      isSortable={false}
      size="md"
      useZebraStyles={false}
      translateWithId={tableTranslateWithId}
      render={({
        rows,
        headers,
        getTableProps,
        getHeaderProps,
        getRowProps,
        getCellProps,
        getSelectionProps,
        getBatchActionProps,
        selectedRows,
      }) => (
        <TableContainer>
          <div className="carbon-station-toolbar"><TableToolbar>
            <TableBatchActions {...getBatchActionProps()} translateWithId={tableBatchTranslateWithId}>
              <TableBatchAction
                renderIcon={Copy}
                onClick={() => {
                  copiedStationsRef.current = selectedRows
                    .map((row) => stationById.get(row.id))
                    .filter((station): station is StationItem => Boolean(station));
                }}
              >
                批量复制
              </TableBatchAction>
              <TableBatchAction
                renderIcon={TrashCan}
                onClick={() => onBatchDelete(selectedRows.map((row) => row.id))}
              >
                删除
              </TableBatchAction>
            </TableBatchActions>
          </TableToolbar>
          </div>

          <Table {...getTableProps()} className="carbon-station-table" size="md" useZebraStyles={false} aria-label="站点列表">

            <TableHead>
              <TableRow>
                <TableSelectAll {...getSelectionProps()} />
                {headers.map((header) => (
                  <TableHeader
                    {...getHeaderProps({ header })}
                    key={header.key}
                    aria-label={header.key === 'actions' ? '操作' : undefined}
                  >
                    {header.header}
                  </TableHeader>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((row) => {
                const station = stationById.get(row.id);

                if (!station) {
                  return null;
                }

                const displayName = station.chName.trim() || '未命名';
                const isCurrent = station.id === currentStnId;

                return (
                  <TableRow
                    {...getRowProps({ row })}
                    key={row.id}
                    aria-current={isCurrent ? 'true' : undefined}
                    onContextMenu={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      setContextMenu({ x: event.clientX, y: event.clientY, station });
                    }}
                    onClick={(event) => {
                      const target = event.target as HTMLElement;
                      if (target.closest('input, label')) {
                        return;
                      }
                      onSelect(station.id);
                    }}
                  >
                    <TableSelectRow {...getSelectionProps({ row })} />
                    {row.cells.map((cell) => {
                      const header = cell.info.header;

                      return (
                        <TableCell {...getCellProps({ cell })} key={cell.id}>
                          {header === 'chName' ? displayName : null}
                          {header === 'enName' ? station.enName : null}
                          {header === 'transfer' ? (
                            station.transfer.length > 0 ? (
                              <Stack
                                orientation="horizontal"
                                gap={2}
                                className="carbon-transfer-badges"
                              >
                                {station.transfer.map((line) => (
                                  <Tag
                                    key={`${station.id}-${line.id}-${line.color}-${line.textColor}`}
                                    type="outline"
                                    size="sm"
                                    className="carbon-transfer-badge"
                                    style={{
                                      backgroundColor: line.color,
                                      color: line.textColor,
                                      borderColor: line.color,
                                    }}
                                  >
                                    {line.id}
                                  </Tag>
                                ))}
                              </Stack>
                            ) : (
                              '—'
                            )
                          ) : null}
                          {header === 'actions' ? (
                            <div className="carbon-station-row-actions">
                              <IconButton
                                label="编辑"
                                kind="ghost"
                                size="sm"
                                align="top-end"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  onEdit(station);
                                }}
                              >
                                <Edit size={16} />
                              </IconButton>
                              <IconButton
                                label={`删除 ${displayName}`}
                                kind="danger--ghost"
                                size="sm"
                                align="top-end"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  onRequestDelete(station);
                                }}
                              >
                                <TrashCan size={16} />
                              </IconButton>
                            </div>
                          ) : null}
                        </TableCell>
                      );
                    })}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>

          {stations.length === 0 ? (
            <Stack gap={5} className="carbon-station-empty">
              <p className="cds--type-body-compact-01">
                暂无站点。使用以下按钮添加第一个站点
              </p>
              <Button kind="tertiary" size="sm" onClick={onAddFirstStation}>
                添加第一个站点
              </Button>
            </Stack>
          ) : null}
        </TableContainer>
      )}
    />
      <Menu
        open={contextMenu !== null}
        x={contextMenu?.x ?? 0}
        y={contextMenu?.y ?? 0}
        onClose={closeContextMenu}
        label="站点操作"
        menuAlignment="bottom-start"
      >
        <MenuItem
          label="复制本站"
          renderIcon={Copy}
          onClick={() => {
            if (contextMenu) {
              copiedStationsRef.current = [contextMenu.station];
            }
            closeContextMenu();
          }}
        />
        <MenuItem
          label="在前粘贴"
          renderIcon={Paste}
          disabled={copiedStationsRef.current.length === 0}
          onClick={() => {
            if (contextMenu && copiedStationsRef.current.length > 0) {
              onDuplicateStations(copiedStationsRef.current, contextMenu.station, 'before');
            }
            closeContextMenu();
          }}
        />
        <MenuItem
          label="在后粘贴"
          renderIcon={Paste}
          disabled={copiedStationsRef.current.length === 0}
          onClick={() => {
            if (contextMenu && copiedStationsRef.current.length > 0) {
              onDuplicateStations(copiedStationsRef.current, contextMenu.station, 'after');
            }
            closeContextMenu();
          }}
        />
        <MenuItemDivider />
        <MenuItem
          label="在前插入"
          renderIcon={Add}
          onClick={() => {
            if (contextMenu) {
              onInsertBefore(contextMenu.station);
            }
            closeContextMenu();
          }}
        />
        <MenuItem
          label="在右插入"
          renderIcon={Add}
          onClick={() => {
            if (contextMenu) {
              onInsertAfter(contextMenu.station);
            }
            closeContextMenu();
          }}
        />
        <MenuItemDivider />
        <li className="carbon-menu-heading" aria-hidden="true">
          站点类型
        </li>
        <MenuItemRadioGroup
          label="站点类型"
          items={['none', 'railway', 'airport'] as StationType[]}
          itemToString={(item) =>
            stationTypeOptions.find((option) => option.value === item)?.label ?? String(item)
          }
          selectedItem={contextMenu?.station.type}
          onChange={(type) => {
            if (contextMenu) {
              onSetStationType(contextMenu.station, type as StationType);
            }
            closeContextMenu();
          }}
        />
        <MenuItemDivider />
        <MenuItem
          label="设置"
          renderIcon={Edit}
          onClick={() => {
            if (contextMenu) {
              onEdit(contextMenu.station);
            }
            closeContextMenu();
          }}
        />
        <MenuItemDivider />
        <MenuItem
          label="删除"
          kind="danger"
          dangerDescription="删除站点"
          renderIcon={TrashCan}
          onClick={() => {
            if (contextMenu) {
              onRequestDelete(contextMenu.station);
            }
            closeContextMenu();
          }}
        />
      </Menu>

    </>
  );
};

const MemoizedCarbonStationTable = memo(CarbonStationTable);

const FALLBACK_LINE_SWATCH = '#8c989f';

const resolveLineSwatch = (network: BuiltinStationNetwork, lineId: string) => {
  const color =
    network === 'jianban' ? resolveJianbanLineBackgroundColor(lineId) : getNjmetroLineBackgroundColor(lineId);

  return color ?? FALLBACK_LINE_SWATCH;
};

const LineSwatch = ({ color }: Readonly<{ color: string }>) => (
  <span className="carbon-line-swatch" style={{ backgroundColor: color }} aria-hidden="true" />
);

/**
 * Carbon `MenuItemGroup` 只把 label 渲染成 `aria-label`，没有可见标题。
 * 这里补一个纯展示的 `<li>`，把原版的分组标题真正显示出来（D47）。
 */
type FillLineOption = Readonly<{
  id: string;
  label: string;
  network: BuiltinStationNetwork;
  lineId: string;
  group: string;
  color: string;
}>;

const openedLineGroup = '南京地铁现有线网（截止 2026.10）';
const jianbanLineGroup = '简办动态演示线网（BV1Bw41127DF）';

const fillLineOptions: FillLineOption[] = [
  ...builtinOpenedLineIds.map((lineId) => ({
    id: `opened-${lineId}`,
    label: `${lineId}（现有线网）`,
    network: 'opened' as const,
    lineId,
    group: openedLineGroup,
    color: resolveLineSwatch('opened', lineId),
  })),
  ...builtinOpenedYamlPresets.map((preset) => ({
    id: `opened-preset-${preset.id}`,
    label: `${preset.label}（现有线网）`,
    network: 'opened' as const,
    lineId: preset.id,
    group: openedLineGroup,
    color: resolveOpenedYamlPresetSwatch(preset),
  })),
  ...builtinJianbanLineIds.map((lineId) => ({
    id: `jianban-${lineId}`,
    label: `${lineId}（简办未来线网）`,
    network: 'jianban' as const,
    lineId,
    group: jianbanLineGroup,
    color: resolveLineSwatch('jianban', lineId),
  })),
];

type CarbonLineSearchProps = Readonly<{
  onFill: (network: BuiltinStationNetwork, lineId: string, label?: string) => void;
  className?: string;
}>;

/**
 * 线路搜索使用 Carbon ComboBox：它本身就是可输入过滤的下拉文本框，
 * 不再用 Search + Popover 自行拼装过滤/选中行为。
 */
const CarbonLineSearch = ({ onFill, className }: CarbonLineSearchProps) => {
  const id = `fill-line-${useId().replace(/:/g, '')}`;
  const [selectedLine, setSelectedLine] = useState<FillLineOption | null>(null);

  return (
    <>
      <div className={`carbon-line-search${className ? ` ${className}` : ''}`}>
        <ComboBox
          id={id}
          aria-label="搜索并导入线路"
          titleText="搜索并导入线路"
          placeholder="搜索线路，如 1（现有线网）"
          size="sm"
          autoAlign
          items={fillLineOptions}
          selectedItem={selectedLine}
          shouldFilterItem={({ item, inputValue }) =>
            !inputValue || item.label.toLowerCase().includes(inputValue.toLowerCase())
          }
          itemToString={(item) => item?.label ?? ''}
          itemToElement={(item) => (
            <span className="carbon-line-search__result">
              <LineSwatch color={item.color} />
              <span>{item.label}</span>
            </span>
          )}
          onChange={({ selectedItem }) => {
            if (selectedItem) {
              onFill(selectedItem.network, selectedItem.lineId, selectedItem.label);
              setSelectedLine(null);
            }
          }}
        />
      </div>
    </>
  );
};


type BadgeDownloadFormat = 'svg' | BadgeRasterFormat;

const badgeFormatOptions: { value: BadgeDownloadFormat; label: string; disabled?: boolean }[] = [
  { value: 'svg', label: 'SVG' },
  { value: 'png', label: 'PNG' },
  { value: 'jpeg', label: 'JPEG' },
  { value: 'webp', label: 'WebP', disabled: !webpRasterExportSupported },
];

const exportScaleOptions = ['0.5', '1', '1.5', '2', '3'];

type PreviewOutputKey = 'current' | 'direction' | 'route';

type PreviewSelection = {
  selectedOutputs: Set<PreviewOutputKey>;
  toggleOutput: (key: PreviewOutputKey, checked: boolean) => void;
};

const PreviewSelectionContext = createContext<PreviewSelection | null>(null);

const PreviewSelectionProvider = ({ children }: Readonly<{ children: ReactNode }>) => {
  const [selectedOutputs, setSelectedOutputs] = useState<Set<PreviewOutputKey>>(
    () => new Set<PreviewOutputKey>(['current', 'direction', 'route']),
  );
  const toggleOutput = useCallback((key: PreviewOutputKey, checked: boolean) => {
    setSelectedOutputs((current) => {
      const next = new Set(current);
      if (checked) {
        next.add(key);
      } else {
        next.delete(key);
      }
      return next;
    });
  }, []);
  const value = useMemo(
    () => ({ selectedOutputs, toggleOutput }),
    [selectedOutputs, toggleOutput],
  );

  return <PreviewSelectionContext.Provider value={value}>{children}</PreviewSelectionContext.Provider>;
};

type FontStatusValue = {
  results: FontDetectionResult[];
  state: FontDetectionState;
  missingFontFamilies: string[];
};

const FontStatusContext = createContext<FontStatusValue | null>(null);

const FontStatusProvider = ({ children }: Readonly<{ children: ReactNode }>) => {
  const [results, setResults] = useState<FontDetectionResult[]>(fallbackFontDetectionResults);
  const [state, setState] = useState<FontDetectionState>('idle');
  const missingFontFamilies = useMemo(
    () =>
      results
        .filter((result) => !result.detected)
        .map((result) => result.fontFamily),
    [results],
  );

  useEffect(() => {
    let cancelled = false;

    setState('checking');

    void (async () => {
      const nextResults = await detectTargetFonts();

      if (cancelled) {
        return;
      }

      setResults(nextResults);
      setState('done');
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const value = useMemo(
    () => ({ results, state, missingFontFamilies }),
    [missingFontFamilies, results, state],
  );

  return <FontStatusContext.Provider value={value}>{children}</FontStatusContext.Provider>;
};

const useFontStatus = () => {
  const context = useContext(FontStatusContext);

  if (!context) {
    throw new Error('useFontStatus must be used within FontStatusProvider');
  }

  return context;
};
type PreviewFrame = {
  previewGenerator: GeneratorState;
  previewLoading: boolean;
};

const PreviewFrameContext = createContext<PreviewFrame | null>(null);
const PreviewPendingContext = createContext<boolean | null>(null);

const PreviewRuntimeProvider = ({ children }: Readonly<{ children: ReactNode }>) => {
  const generator = useAppSelector(selectGeneratorPresent);
  const previewGenerator = useDeferredValue(generator);
  const previewLoading = usePreviewLoadingOverlay(generator, 16);
  const previewPending = previewGenerator !== generator;
  const frame = useMemo(
    () => ({ previewGenerator, previewLoading }),
    [previewGenerator, previewLoading],
  );

  return (
    <PreviewFrameContext.Provider value={frame}>
      <PreviewPendingContext.Provider value={previewPending}>
        {children}
      </PreviewPendingContext.Provider>
    </PreviewFrameContext.Provider>
  );
};

const usePreviewFrame = () => {
  const context = useContext(PreviewFrameContext);

  if (!context) {
    throw new Error('usePreviewFrame must be used within PreviewRuntimeProvider');
  }

  return context;
};

const usePreviewPending = () => {
  const context = useContext(PreviewPendingContext);

  if (context === null) {
    throw new Error('usePreviewPending must be used within PreviewRuntimeProvider');
  }

  return context;
};
const usePreviewSelection = () => {
  const context = useContext(PreviewSelectionContext);

  if (!context) {
    throw new Error('usePreviewSelection must be used within PreviewSelectionProvider');
  }

  return context;
};
const previewOutputs: ReadonlyArray<{
  key: PreviewOutputKey;
  title: string;
  fileName: string;
  previewId: string;
}> = [
  {
    key: 'current',
    title: '当前站吊板',
    fileName: 'current-station-badge.svg',
    previewId: 'carbon-preview-current',
  },
  {
    key: 'direction',
    title: '方向吊板',
    fileName: 'direction-badge.svg',
    previewId: 'carbon-preview-direction',
  },
  {
    key: 'route',
    title: '线路图吊板',
    fileName: 'route-badge.svg',
    previewId: 'carbon-preview-route',
  },
];

const outputFileExtension = (format: BadgeDownloadFormat) => (format === 'jpeg' ? 'jpg' : format);

const parseExportScale = (raw: string) => {
  const value = Number.parseFloat(raw.trim());
  return Number.isFinite(value) && value > 0 ? value : 1;
};

const escapeHtml = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const printSvgMarkup = (markup: string, title: string) => {
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.position = 'fixed';
  frame.style.insetInlineEnd = '0';
  frame.style.insetBlockEnd = '0';
  frame.style.inlineSize = '0';
  frame.style.blockSize = '0';
  frame.style.border = '0';
  document.body.appendChild(frame);
  const doc = frame.contentDocument;

  if (!doc) {
    frame.remove();
    return;
  }

  frame.onload = () => {
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
    window.setTimeout(() => frame.remove(), 1000);
  };

  doc.open();
  doc.write(
    `<!doctype html><html><head><title>${escapeHtml(title)}</title>` +
      '<style>@page{size:auto;margin:12mm}html,body{margin:0}svg{display:block;width:100%;height:auto}</style>' +
      `</head><body>${markup}</body></html>`,
  );
  doc.close();
};

type CarbonDownloadBarProps = Readonly<{
  exportHeight: number;
  className?: string;
}>;

const CarbonDownloadBar = ({
  exportHeight,
  className,
}: CarbonDownloadBarProps) => {
  const { missingFontFamilies, state: fontState } = useFontStatus();
  const previewPending = usePreviewPending();
  const { selectedOutputs } = usePreviewSelection();
  const [isBusy, setIsBusy] = useState(false);
  const [downloadNotice, setDownloadNotice] = useState<{
    kind: 'info' | 'success' | 'error';
    title: string;
    subtitle: string;
  } | null>(null);
  const [pendingExportAction, setPendingExportAction] = useState<
    | { type: 'print' }
    | { type: 'download'; format: BadgeDownloadFormat }
    | null
  >(null);
  const preparingTimerRef = useRef<number | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const preparingNotifiedRef = useRef(false);
  const outputs = previewOutputs.filter((output) => selectedOutputs.has(output.key));
  const fileCount = outputs.length;
  const availableFormats = badgeFormatOptions.filter((option) => !option.disabled);

  useEffect(
    () => () => {
      if (preparingTimerRef.current !== null) {
        window.clearTimeout(preparingTimerRef.current);
      }

      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
    },
    [],
  );

  const clearNoticeTimers = () => {
    if (preparingTimerRef.current !== null) {
      window.clearTimeout(preparingTimerRef.current);
      preparingTimerRef.current = null;
    }

    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
      noticeTimerRef.current = null;
    }
  };

  const markDownloadStarted = () => {
    if (!preparingNotifiedRef.current) {
      return;
    }

    preparingNotifiedRef.current = false;
    setDownloadNotice({
      kind: 'success',
      title: '下载已开始',
      subtitle: '文件准备完成，浏览器将开始下载。',
    });

    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }

    noticeTimerRef.current = window.setTimeout(() => {
      setDownloadNotice(null);
      noticeTimerRef.current = null;
    }, 3000);
  };

  const getSvgElement = (previewId: string) => {
    const candidate = document.getElementById(previewId)?.querySelector('svg');
    return candidate instanceof SVGSVGElement ? candidate : null;
  };

  const handleDownload = async (format: BadgeDownloadFormat) => {
    if (isBusy || previewPending || fileCount === 0) {
      return;
    }

    setIsBusy(true);
    clearNoticeTimers();
    setDownloadNotice(null);
    preparingNotifiedRef.current = false;
    preparingTimerRef.current = window.setTimeout(() => {
      preparingNotifiedRef.current = true;
      setDownloadNotice({
        kind: 'info',
        title: '正在准备下载',
        subtitle: '文件准备完成后会提示你开始下载。',
      });
      preparingTimerRef.current = null;
    }, 500);

    try {
      if (fileCount === 1) {
        const output = outputs[0];
        const svgElement = getSvgElement(output.previewId);

        if (!svgElement) {
          return;
        }

        if (format === 'svg') {
          downloadBadgeSvg(svgElement, output.fileName, exportHeight);
          markDownloadStarted();
          return;
        }

        if (await downloadBadgeRaster(svgElement, output.fileName, format, exportHeight)) {
          markDownloadStarted();
        } else {
          setDownloadNotice({
            kind: 'error',
            title: '导出失败',
            subtitle: '请重试。',
          });
        }
        return;
      }

      const { default: JSZip } = await import('jszip');
      const zip = new JSZip();

      for (const output of outputs) {
        const svgElement = getSvgElement(output.previewId);

        if (!svgElement) {
          continue;
        }

        const baseName = output.fileName.replace(/\.svg$/i, '');
        const extension = outputFileExtension(format);
        let blob: Blob | null;

        if (format === 'svg') {
          blob = new Blob([new XMLSerializer().serializeToString(svgElement)], {
            type: 'image/svg+xml;charset=utf-8',
          });
        } else {
          blob = await exportSvgToRasterBlob(svgElement, format, exportHeight);
        }

        if (blob) {
          zip.file(`${baseName}.${extension}`, blob);
        }
      }

      const blob = await zip.generateAsync({ type: 'blob' });

      triggerBlobDownload(blob, 'njmetro-badges.zip');
      markDownloadStarted();
    } finally {
      if (preparingTimerRef.current !== null) {
        window.clearTimeout(preparingTimerRef.current);
        preparingTimerRef.current = null;
      }
      setIsBusy(false);
    }
  };

  const handlePrint = () => {
    const markups = outputs
      .map((output) => {
        const svgElement = getSvgElement(output.previewId);
        return svgElement
          ? `<div style="break-after:page">${new XMLSerializer().serializeToString(svgElement)}</div>`
          : '';
      })
      .filter(Boolean);

    if (markups.length > 0) {
      printSvgMarkup(markups.join(''), '吊板');
    }
  };

  const requestExport = (action: { type: 'print' } | { type: 'download'; format: BadgeDownloadFormat }) => {
    if (fontState === 'done' && missingFontFamilies.length > 0) {
      setPendingExportAction(action);
      return;
    }

    if (action.type === 'print') {
      handlePrint();
    } else {
      void handleDownload(action.format);
    }
  };

  const confirmFontWarning = () => {
    const action = pendingExportAction;
    setPendingExportAction(null);

    if (!action) {
      return;
    }

    if (action.type === 'print') {
      handlePrint();
    } else {
      void handleDownload(action.format);
    }
  };

  return (
    <div className={`carbon-download-bar${className ? ` ${className}` : ''}`}>
      <div className="carbon-download-bar__content">
        <div className="carbon-download-bar__actions">
          <IconButton
            label="打印所选吊板"
            kind="ghost"
            size="lg"
            align="top-end"
            disabled={isBusy || previewPending || fileCount === 0}
            onClick={() => requestExport({ type: 'print' })}
          >
            <Printer />
          </IconButton>
          <MenuButton
            label="以格式下载"
            kind="primary"
            size="lg"
            menuAlignment="top-end"
            className="carbon-format-menu"
            disabled={isBusy || previewPending || fileCount === 0}
          >
            {availableFormats.map((option) => (
              <MenuItem
                key={option.value}
                label={option.label}
                onClick={() => requestExport({ type: 'download', format: option.value })}
              />
            ))}
          </MenuButton>
        </div>
      </div>
      <CarbonConfirmDialog
        id="font-download-warning"
        open={pendingExportAction !== null}
        title="字体可能缺失"
        confirmText={pendingExportAction?.type === 'print' ? '仍要打印' : '仍要下载'}
        onCancel={() => setPendingExportAction(null)}
        onConfirm={confirmFontWarning}
      >
        <span>
          {`未检测到 ${missingFontFamilies.join('、')}。导出的图片可能使用替代字体，导致文字尺寸或字形发生变化。`}
        </span>
        <br />
        <span>
          建议在已安装这些字体的 Windows 电脑上操作，或先安装缺失字体并刷新页面后重试。
        </span>
      </CarbonConfirmDialog>
      {downloadNotice ? (
        <ToastNotification
          kind={downloadNotice.kind}
          title={downloadNotice.title}
          subtitle={downloadNotice.subtitle}
          className="carbon-download-toast"
          onClose={() => setDownloadNotice(null)}
        />
      ) : null}
    </div>
  );
};

type CarbonBadgeCardProps = Readonly<{
  title: string;
  previewId: string;
  selected: boolean;
  onSelectedChange: (checked: boolean) => void;
  children: ReactNode;
}>;

/** 预览卡：Carbon 外壳 + 原样渲染的产品 SVG。 */
const CarbonBadgeCard = ({
  title,
  previewId,
  selected,
  onSelectedChange,
  children,
}: CarbonBadgeCardProps) => {
  return (
    <div className="carbon-badge-card">
      <div className="carbon-badge-card__heading">
        <div className="carbon-badge-card__title-group">
          <Checkbox
            id={`${previewId}-selected`}
            className="carbon-badge-card__select"
            labelText={`选择${title}`}
            hideLabel
            checked={selected}
            onChange={(_event, { checked }) => onSelectedChange(checked)}
          />
          <h2 className="carbon-badge-card__title cds--type-heading-compact-02">{title}</h2>
        </div>

      </div>
      <div id={previewId} className="carbon-badge-preview">
        {children}
      </div>
    </div>
  );
};

type CarbonPreviewPaneProps = Readonly<{
  previewGenerator: GeneratorState;
  previewLoading: boolean;
}>;

const MemoizedCurrentStationBadge = memo(CurrentStationBadge);
const MemoizedDirectionBadge = memo(DirectionBadge);
const MemoizedRouteBadge = memo(RouteBadge);

const CarbonPreviewPane = ({
  previewGenerator,
  previewLoading,
}: CarbonPreviewPaneProps) => {
  const { state: fontDetectionState, missingFontFamilies } = useFontStatus();
  const { selectedOutputs, toggleOutput: onToggleOutput } = usePreviewSelection();

  return (
  <aside className="carbon-preview" aria-label="结果预览">
    <div className="carbon-preview__scroll">
    {fontDetectionState === 'done' && missingFontFamilies.length > 0 ? (
      <div className="carbon-preview__font-warning">
        <InlineNotification
          kind="warning"
          lowContrast
          hideCloseButton
          title="字体检测未通过"
          subtitle={`未检测到 ${missingFontFamilies.join('、')}。建议在已安装这些字体的 Windows 电脑上导出，或安装字体后刷新页面。`}
        />
      </div>
    ) : null}
    <Stack gap={7}>
      {previewLoading ? (
        <div className="carbon-preview__loading" aria-live="polite" aria-busy="true">
          <div className="carbon-preview__skeleton">
            {[0, 1, 2].map((index) => (
              <div className="carbon-preview__skeleton-card" key={index}>
                <SkeletonText heading width="32%" />
                <SkeletonPlaceholder className="carbon-preview__skeleton-canvas" />
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <section className="carbon-section carbon-section--result" aria-label="预览">
        <CarbonBadgeCard
          title="当前站吊板"
          previewId="carbon-preview-current"
          selected={selectedOutputs.has('current')}
          onSelectedChange={(checked) => onToggleOutput('current', checked)}
        >
          <MemoizedCurrentStationBadge data={previewGenerator} />
        </CarbonBadgeCard>

        <CarbonBadgeCard
          title="方向吊板"
          previewId="carbon-preview-direction"
          selected={selectedOutputs.has('direction')}
          onSelectedChange={(checked) => onToggleOutput('direction', checked)}
        >
          <MemoizedDirectionBadge data={previewGenerator} />
        </CarbonBadgeCard>

        <CarbonBadgeCard
          title="线路图吊板"
          previewId="carbon-preview-route"
          selected={selectedOutputs.has('route')}
          onSelectedChange={(checked) => onToggleOutput('route', checked)}
        >
          <MemoizedRouteBadge data={previewGenerator} />
        </CarbonBadgeCard>
      </section>
    </Stack>
    </div>
  </aside>
  );
};

const MemoizedCarbonPreviewPane = memo(CarbonPreviewPane);
const PreviewHost = () => {
  const { previewGenerator, previewLoading } = usePreviewFrame();

  return (
    <MemoizedCarbonPreviewPane
      previewGenerator={previewGenerator}
      previewLoading={previewLoading}
    />
  );
};


/* -------------------------------------------------------------------------------------------------
 * 编辑换乘与类型（D12–D20）
 * ----------------------------------------------------------------------------------------------- */

export type StationMetaDraft = {
  chName: string;
  enName: string;
  type: StationType;
  transfer: TransferLine[];
};

const directionOptions = [
  { value: 'l' as const, label: '左' },
  { value: 'r' as const, label: '右' },
];


const stationTypeOptions: { label: string; value: StationType }[] = [
  { label: '无', value: 'none' },
  { label: '火车站', value: 'railway' },
  { label: '机场', value: 'airport' },
];

const createEmptyTransferLine = (): TransferLine => ({
  id: '',
  color: '#8c989f',
  textColor: '#ffffff',
});

type CarbonStationFormDialogProps = Readonly<{
  initialValue: StationMetaDraft;
  modeLabel: string;
  open: boolean;
  onClose: () => void;
  onExited?: () => void;
  onChange: (draft: StationMetaDraft) => void;
  onDelete: () => void;
}>;

/** 编辑期间只改本地草稿；关闭窗口时一次性提交，换乘编号改色逻辑沿用 C13/C75。 */
const CarbonStationFormDialog = ({
  initialValue,
  modeLabel,
  open,
  onClose,
  onExited,
  onChange,
  onDelete,
}: CarbonStationFormDialogProps) => {
  const idBase = useId().replace(/:/g, '');
  const typeFieldId = `${idBase}-station-type`;
  const [draft, setDraft] = useState(initialValue);
  const autoFillNjmetroLineColor = useAppSelector(selectAutoFillNjmetroLineColor);
  const draftRef = useRef(draft);

  draftRef.current = draft;

  const patchDraft = (updater: (current: StationMetaDraft) => StationMetaDraft) => {
    const next = updater(draftRef.current);
    draftRef.current = next;
    setDraft(next);
  };

  const handleSubmit = () => {
    onChange(draftRef.current);
    onClose();
  };

  const updateTransferLine = (index: number, field: keyof TransferLine, value: string) => {
    patchDraft((current) => ({
      ...current,
      transfer: current.transfer.map((line, lineIndex) => {
        if (lineIndex !== index) {
          return line;
        }

        const next = { ...line, [field]: value };

        if (field === 'id' && autoFillNjmetroLineColor) {
          const upper = value.trim().toUpperCase();
          const paletteColor = getNjmetroLineBackgroundColor(upper);
          const paletteText = getNjmetroLineForegroundColor(upper);

          if (paletteColor) {
            next.color = paletteColor;
          }

          if (paletteText) {
            next.textColor = paletteText;
          }
        }

        return next;
      }),
    }));
  };

  const addTransferLine = () => {
    patchDraft((current) => ({
      ...current,
      transfer: [...current.transfer, createEmptyTransferLine()],
    }));
  };

  const removeTransferLine = (index: number) => {
    patchDraft((current) => ({
      ...current,
      transfer: current.transfer.filter((_, lineIndex) => lineIndex !== index),
    }));
  };

  return (
    <CarbonDialog
      id={OVERLAY_IDS.stationForm}
      open={open}
      title={modeLabel}
      size="sm"
      selectorPrimaryFocus={`#${typeFieldId}`}
      closeIconDescription="关闭弹窗"
      onClose={handleSubmit}
      onExited={onExited}
      hasScrollingContent
      footer={
        <>
          <Button kind="danger" onClick={onDelete}>
            删除站点
          </Button>
          <Button kind="primary" onClick={handleSubmit}>
            提交
          </Button>
        </>
      }
    >
      <Stack gap={7}>
        <CarbonFormSection title="站点信息">
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(12rem, 1fr))',
              gap: 'var(--cds-spacing-05)',
            }}
          >
          <TextInput
            id={`${idBase}-station-ch-name`}
            labelText="中文名"
            value={draft.chName}
            autoComplete="off"
            spellCheck={false}
            onChange={(event) => patchDraft((current) => ({ ...current, chName: event.target.value }))}
          />
          <TextInput
            id={`${idBase}-station-en-name`}
            labelText="英文名"
            value={draft.enName}
            autoComplete="off"
            spellCheck={false}
            onChange={(event) => patchDraft((current) => ({ ...current, enName: event.target.value }))}
          />
          <Dropdown
            id={typeFieldId}
            titleText="站点类型"
            label="站点类型"
            items={stationTypeOptions}
            itemToString={(item) => item?.label ?? ''}
            selectedItem={
              stationTypeOptions.find((item) => item.value === draft.type) ?? null
            }
            onChange={({ selectedItem }) => {
              if (selectedItem) {
                patchDraft((current) => ({ ...current, type: selectedItem.value }));
              }
            }}
          />
          </div>
        </CarbonFormSection>

        <CarbonFormSection title="换乘线路">
          <Stack gap={5}>
            {draft.transfer.length > 0 ? (
            draft.transfer.map((line, index) => (
              <Tile key={`transfer-line-${index}`}>
                <Layer>
                  <div className="carbon-transfer-line">
                    <TextInput
                      id={`${idBase}-transfer-id-${index}`}
                      labelText="线路编号"
                      hideLabel={false}
                      placeholder="例如：2 或 S1"
                      value={line.id}
                      onChange={(event) => updateTransferLine(index, 'id', event.target.value)}
                    />
                    <LineColorPair
                      colorId={`${idBase}-transfer-color-${index}`}
                      textColorId={`${idBase}-transfer-text-color-${index}`}
                      color={line.color}
                      textColor={line.textColor}
                      onColorCommit={(next) => updateTransferLine(index, 'color', next)}
                      onTextColorCommit={(next) => updateTransferLine(index, 'textColor', next)}
                    />
                    <div className="carbon-transfer-line__actions">
                      <Button
                        kind="danger--tertiary"
                        size="md"
                        renderIcon={TrashCan}
                        onClick={() => removeTransferLine(index)}
                      >
                        删除换乘线路
                      </Button>
                    </div>
                  </div>
                </Layer>
              </Tile>
            ))
          ) : (
            <p className="cds--type-body-compact-01">暂无换乘线路</p>
          )}
          <Stack orientation="horizontal" gap={3}>
            <Button kind="tertiary" size="md" renderIcon={Add} onClick={addTransferLine}>
              添加换乘线路
            </Button>
          </Stack>
          </Stack>
        </CarbonFormSection>
      </Stack>
    </CarbonDialog>
  );
};

const stationToMetaDraft = (station: StationItem): StationMetaDraft => ({
  chName: station.chName,
  enName: station.enName,
  type: station.type,
  transfer: station.transfer.map((line) => ({ ...line })),
});


/* -------------------------------------------------------------------------------------------------
 * 关于 / 参考样例（D35、D32）
 * ----------------------------------------------------------------------------------------------- */

const appName = '南京地铁屏蔽门吊板生成器';
const personalBlogUrl = 'https://umamichi.moe/';
const licenseUrl = 'https://github.com/kyuri-metro/njmetro-railmap-creator/blob/main/LICENSE';
const githubUrl = 'https://github.com/kyuri-metro/njmetro-railmap-creator';
const githubIssuesUrl = `${githubUrl}/issues`;
const changelogUrl = `${githubUrl}/blob/main/CHANGELOG.md`;
const jianbanAttributionUrl = `${githubUrl}/blob/main/docs/builtin-jianban-attribution.md`;
const jianbanVideoUrl = 'https://www.bilibili.com/video/BV1Bw41127DF';

const CarbonAboutDialog = ({ open, onClose }: Readonly<{ open: boolean; onClose: () => void }>) => (
  <AboutModal
    open={open}
    onClose={onClose}
    title={appName}
    version={`版本 ${appVersion} · Beta`}
    copyrightText="© 2026"
    closeIconDescription="关闭关于"
    modalAriaLabel="关于"
    logo={<span aria-hidden="true" />}
    links={[
      <Link key="blog" href={personalBlogUrl} target="_blank" rel="noreferrer">
        个人博客
      </Link>,
      <Link key="source" href={githubUrl} target="_blank" rel="noreferrer">
        源代码
      </Link>,
      <Link key="changelog" href={changelogUrl} target="_blank" rel="noreferrer">
        变更日志
      </Link>,
      <Link key="license" href={licenseUrl} target="_blank" rel="noreferrer">
        许可证
      </Link>,
      <Link key="docs" href={docsReferenceUrl} target="_blank" rel="noreferrer">
        参考资料
      </Link>,
      <Link key="issues" href={githubIssuesUrl} target="_blank" rel="noreferrer">
        问题反馈
      </Link>,
    ]}
    content={
      <div className="carbon-about-content">

        <span>
        <strong>致谢：</strong>本软件在设计上受到{' '}
        <Link href="https://github.com/railmapgen/rmg" target="_blank" rel="noreferrer">
          Rail Map Generator (RMG)
        </Link>{' '}
        的启发，在此表示感谢。「简办」内置站点模板来自 B 站「简办动态演示」{' '}
        <Link href={jianbanVideoUrl} target="_blank" rel="noreferrer">
          BV1Bw41127DF
        </Link>{' '}
        （公开建设规划等为依据），经作者私信授权用于本站；并致谢 @纵横金陵、@萝铁杂谈、@油坊桥上的灯、@北落师门b0125
        等对数据表、线路图等提出建议及修正的简办视频贡献者，以及私信或评论对简办动态演示提供信息的网友。详情见{' '}
        <Link href={jianbanAttributionUrl} target="_blank" rel="noreferrer">
          docs/builtin-jianban-attribution.md
        </Link>
        。
        <br />
        <br />
        <strong>其中包含在建或规划研究中线路，站点设置与线路走向都有可能变化；请以市政府或地铁官方最终公布为准。</strong>
        <br />
        <br />
        <strong>反馈：</strong>欢迎通过{' '}
        <Link href={githubIssuesUrl} target="_blank" rel="noreferrer">
          GitHub Issues
        </Link>{' '}
        报告 bug、提出功能建议或分享使用体验！
        </span>
      </div>
    }
  />
);

/* -------------------------------------------------------------------------------------------------
 * iframe 工具弹层（D36 / D37）
 * ----------------------------------------------------------------------------------------------- */

type CarbonIframeDialogProps = Readonly<{
  id: string;
  open: boolean;
  title: string;
  note: ReactNode;
  src: string;
  iframeTitle: string;
  iframeRef?: RefObject<HTMLIFrameElement | null>;
  onClose: () => void;
  onExited?: () => void;
  error?: string;
}>;

const CarbonIframeDialog = ({
  id,
  open,
  title,
  note,
  src,
  iframeTitle,
  iframeRef,
  onClose,
  onExited,
  error,
}: CarbonIframeDialogProps) => (
  <CarbonDialog
    id={id}
    open={open}
    title={title}
    size="lg"
    onClose={onClose}
    onExited={onExited}
    hasScrollingContent
    footer={
      <Button kind="secondary" onClick={onClose}>
        关闭
      </Button>
    }
  >
    <p className="carbon-dialog__note cds--type-helper-text-01">{note}</p>
    {error ? (
      <InlineNotification
        kind="error"
        lowContrast
        hideCloseButton
        title="转换失败"
        subtitle={error}
      />
    ) : null}
    <iframe ref={iframeRef} title={iframeTitle} src={src} className="carbon-tool-iframe" />
  </CarbonDialog>
);

type CarbonKyuriRmgDialogProps = Readonly<{
  open: boolean;
  mode: 'import' | 'export';
  baseUrl: string;
  kyuriYamlForExport: string;
  onClose: () => void;
  onExited?: () => void;
  onImportedYaml: (yaml: string) => void;
}>;

const CarbonKyuriRmgDialog = ({
  open,
  mode,
  baseUrl,
  kyuriYamlForExport,
  onClose,
  onExited,
  onImportedYaml,
}: CarbonKyuriRmgDialogProps) => {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const exportPayloadSentRef = useRef(false);
  const kyuriYamlRef = useRef(kyuriYamlForExport);
  kyuriYamlRef.current = kyuriYamlForExport;

  const flow = mode === 'export' ? 'kyuri-to-rmg' : 'rmg-to-kyuri';
  const iframeSrc = baseUrl ? `${baseUrl}/?hideOutput=1&flow=${flow}` : '';

  useEffect(() => {
    if (!open) {
      exportPayloadSentRef.current = false;
      setError(null);
    }
  }, [open]);

  useIframeToolMessages({
    open,
    baseUrl,
    childSource: KYURI_RMG_CHILD_SOURCE,
    onMessage: (d, { origin }) => {
      if (d.type === 'ready') {
        if (mode === 'export' && iframeRef.current?.contentWindow && !exportPayloadSentRef.current) {
          exportPayloadSentRef.current = true;
          iframeRef.current.contentWindow.postMessage(
            {
              source: KYURI_RMG_PARENT_SOURCE,
              type: 'setKyuriYaml',
              yaml: kyuriYamlRef.current,
              thenConvert: true,
            } as const,
            origin || '*',
          );
        }
        return;
      }

      if (d.type === 'result') {
        if (d.ok && typeof d.yaml === 'string' && mode === 'import') {
          onImportedYaml(d.yaml);
          onClose();
          return;
        }
        if (d.ok && typeof d.json === 'string' && mode === 'export') {
          const blob = new Blob([d.json], { type: 'application/json;charset=utf-8' });
          triggerBlobDownload(blob, 'railmap-rmg.json');
          onClose();
          return;
        }
        if (!d.ok && typeof d.message === 'string') {
          setError(d.message);
        }
      }
    },
  });

  if (!baseUrl) {
    return null;
  }

  return (
    <CarbonIframeDialog
      id={OVERLAY_IDS.kyuriRmg}
      error={error ?? undefined}
      open={open}
      title={mode === 'import' ? '导入 RMG JSON 存档' : '导出 RMG JSON 存档'}
      iframeTitle="Kyuri naive ↔ RMG"
      src={iframeSrc}
      iframeRef={iframeRef}
      onClose={onClose}
      onExited={onExited}
      note={
        mode === 'import'
          ? '在下方粘贴 RMG 参数 JSON，点击「转换」。回到本站后确认即可更新线路。'
          : '正在生成 RMG 参数 JSON，完成后将自动下载。'
      }
    />
  );
};

type CarbonKyuriMetroStudioDialogProps = Readonly<{
  open: boolean;
  baseUrl: string;
  onClose: () => void;
  onImportedYaml: (yaml: string) => void;
}>;

const CarbonKyuriMetroStudioDialog = ({
  open,
  baseUrl,
  onClose,
  onImportedYaml,
}: CarbonKyuriMetroStudioDialogProps) => {
  const [error, setError] = useState<string | null>(null);
  const iframeSrc = baseUrl ? `${baseUrl}/?hideOutput=1&flow=metro-studio-to-kyuri` : '';

  useEffect(() => {
    if (!open) {
      setError(null);
    }
  }, [open]);

  useIframeToolMessages({
    open,
    baseUrl,
    childSource: KYURI_METRO_STUDIO_CHILD_SOURCE,
    onMessage: (d) => {
      if (d.type === 'result') {
        if (d.ok && typeof d.yaml === 'string') {
          onImportedYaml(d.yaml);
          onClose();
          return;
        }
        if (!d.ok && typeof d.message === 'string') {
          setError(d.message);
        }
      }
    },
  });

  if (!baseUrl) {
    return null;
  }

  return (
    <CarbonIframeDialog
      id={OVERLAY_IDS.kyuriMetroStudio}
      error={error ?? undefined}
      open={open}
      title="导入 Metro Studio 工程"
      iframeTitle="Metro Studio → Kyuri naive"
      src={iframeSrc}
      onClose={onClose}
      note={
        <>
          在下方上传或粘贴{' '}
          <Link href="https://metro-studio-iota.vercel.app/" target="_blank" rel="noreferrer">
            Metro Studio
          </Link>{' '}
          （可能需要国际互联网访问）工程 JSON（.metro-studio.json），选择线路后点击「转换」。回到本站后确认即可更新线路。
        </>
      }
    />
  );
};

/* -------------------------------------------------------------------------------------------------
 * App
 * ----------------------------------------------------------------------------------------------- */

const handleUndoRedoShortcut = (
  event: KeyboardEvent,
  canUndo: boolean,
  canRedo: boolean,
  applyUndo: () => void,
  applyRedo: () => void,
) => {
  const mod = event.ctrlKey || event.metaKey;

  if (!mod) {
    return;
  }

  if (event.key === 'z' && !event.shiftKey) {
    if (!canUndo) {
      return;
    }

    event.preventDefault();
    applyUndo();
    return;
  }

  if (event.key === 'y' || (event.key === 'z' && event.shiftKey)) {
    if (!canRedo) {
      return;
    }

    event.preventDefault();
    applyRedo();
  }
};


const StationAddMenu = ({
  onInsert,
}: Readonly<{
  onInsert: (position: 'before' | 'after' | 'start' | 'end') => void;
}>) => {
  const anchorRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<{ x: number; y: number } | null>(null);

  const toggle = () => {
    if (open) {
      setOpen(false);
      return;
    }

    const rect = anchorRef.current?.getBoundingClientRect();
    setPosition(
      rect
        ? {
            x: Math.min(Math.max(8, Math.round(rect.left)), window.innerWidth - 208),
            y: Math.round(rect.bottom + 4),
          }
        : null,
    );
    setOpen(true);
  };

  const insert = (target: 'before' | 'after' | 'start' | 'end') => {
    setOpen(false);
    onInsert(target);
  };

  return (
    <div ref={anchorRef} className="carbon-tab-add-menu">
      <IconButton
        label="添加站点"
        kind="ghost"
        size="lg"
        align="bottom-end"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={toggle}
      >
        <Add size={20} />
      </IconButton>
      <Menu
        open={open}
        x={position?.x ?? 0}
        y={position?.y ?? 0}
        onClose={() => {
          window.setTimeout(() => setOpen(false), 0);
        }}
        label="添加站点"
        menuAlignment="bottom-start"
      >
        <MenuItem label="添加到当前站前" onClick={() => insert('before')} />
        <MenuItem label="添加到当前站后" onClick={() => insert('after')} />
        <MenuItemDivider />
        <MenuItem label="添加到开头" onClick={() => insert('start')} />
        <MenuItem label="添加到结尾" onClick={() => insert('end')} />
      </Menu>
    </div>
  );
};

const StationTableHost = () => {
  const dispatch = useAppDispatch();
  const stations = useAppSelector(selectStations);
  const currentStnId = useAppSelector(selectCurrentStationId);
  const [modalState, setModalState] = useState<{ station: StationItem } | null>(null);
  const [stationModalVisible, setStationModalVisible] = useState(false);
  const [pendingDeleteStation, setPendingDeleteStation] = useState<StationItem | null>(null);
  const [pendingBatchDeleteIds, setPendingBatchDeleteIds] = useState<string[] | null>(null);

  const insertStationRow = useStationInsertion();

  const duplicateStationRows = useCallback(
    (sources: StationItem[], target: StationItem, position: 'before' | 'after') => {
      const copies = sources.map((source) => ({
        ...source,
        id: `station-${crypto.randomUUID()}`,
        transfer: source.transfer.map((line) => ({ ...line })),
      }));

      if (position === 'before') {
        copies.forEach((station) => {
          dispatch(insertStation({ position: 'before', basisId: target.id, station }));
        });
        return;
      }

      [...copies].reverse().forEach((station) => {
        dispatch(insertStation({ position: 'after', basisId: target.id, station }));
      });
    },
    [dispatch],
  );

  const setStationType = useCallback(
    (station: StationItem, type: StationType) => {
      dispatch(updateStation({ ...station, type }));
    },
    [dispatch],
  );

  const handleStationMetaChange = (draft: StationMetaDraft) => {
    if (!modalState) {
      return;
    }

    const live = stations.find((item) => item.id === modalState.station.id) ?? modalState.station;
    startTransition(() => {
      dispatch(
        updateStation({
          ...live,
          chName: draft.chName,
          enName: draft.enName,
          type: draft.type,
          transfer: sanitizeTransfer(draft.transfer),
        }),
      );
    });
  };

  const closeStationModal = () => setStationModalVisible(false);
  const clearStationModal = () => setModalState(null);

  const handleBatchDelete = useCallback((stationIds: string[]) => {
    setPendingBatchDeleteIds(stationIds);
  }, []);

  const handleEditStation = useCallback((station: StationItem) => {
    setModalState({ station });
    setStationModalVisible(true);
  }, []);

  const handleRequestDeleteStation = useCallback((station: StationItem) => {
    setPendingDeleteStation(station);
  }, []);

  const handleSelectStation = useCallback(
    (stationId: string) => {
      startTransition(() => {
        dispatch(setCurrentStation(stationId));
      });
    },
    [dispatch],
  );

  const handleInsertAfter = useCallback(
    (station: StationItem) => insertStationRow('after', station.id),
    [insertStationRow],
  );
  const handleInsertBefore = useCallback(
    (station: StationItem) => insertStationRow('before', station.id),
    [insertStationRow],
  );

  return (
    <>
      <MemoizedCarbonStationTable
        currentStnId={currentStnId}
        stations={stations}
        onAddFirstStation={() => insertStationRow('end')}
        onBatchDelete={handleBatchDelete}
        onDuplicateStations={duplicateStationRows}
        onSetStationType={setStationType}
        onEdit={handleEditStation}
        onInsertAfter={handleInsertAfter}
        onInsertBefore={handleInsertBefore}
        onRequestDelete={handleRequestDeleteStation}
        onSelect={handleSelectStation}
      />

      {modalState ? (
        <CarbonStationFormDialog
          key={modalState.station.id}
          initialValue={stationToMetaDraft(modalState.station)}
          modeLabel="编辑换乘与类型"
          open={stationModalVisible}
          onClose={closeStationModal}
          onExited={clearStationModal}
          onChange={handleStationMetaChange}
          onDelete={() => {
            setPendingDeleteStation(modalState.station);
            closeStationModal();
          }}
        />
      ) : null}

      <CarbonConfirmDialog
        id={OVERLAY_IDS.deleteStationConfirm}
        open={pendingDeleteStation !== null}
        title="确认删除站点"
        confirmText="删除"
        danger
        onCancel={() => setPendingDeleteStation(null)}
        onConfirm={() => {
          if (!pendingDeleteStation) {
            return;
          }

          dispatch(deleteStation(pendingDeleteStation.id));
          setPendingDeleteStation(null);
        }}
      >
        {pendingDeleteStation
          ? pendingDeleteStation.chName.trim()
            ? `确定删除站点「${pendingDeleteStation.chName.trim()}」吗？`
            : '确定删除该站点吗？'
          : ''}
      </CarbonConfirmDialog>

      <CarbonConfirmDialog
        id={OVERLAY_IDS.deleteStationConfirmBatch}
        open={pendingBatchDeleteIds !== null}
        title="确认批量删除站点"
        confirmText="删除"
        danger
        onCancel={() => setPendingBatchDeleteIds(null)}
        onConfirm={() => {
          if (!pendingBatchDeleteIds) {
            return;
          }

          for (const stationId of pendingBatchDeleteIds) {
            dispatch(deleteStation(stationId));
          }
          setPendingBatchDeleteIds(null);
        }}
      >
        {pendingBatchDeleteIds ? `确定删除选中的 ${pendingBatchDeleteIds.length} 个站点吗？` : ''}
      </CarbonConfirmDialog>
    </>
  );
};





type WorkspaceTabsProps = Readonly<{
  isMobileLayout: boolean;
  onFillStations: (network: BuiltinStationNetwork, lineId: string) => void;
  onOpenRmgImport: () => void;
  exportScaleDraft: string;
  onExportScaleChange: (value: string) => void;
  previewPane: ReactNode;
  downloadBar: ReactNode;
}>;

const WorkspaceTabs = ({
  isMobileLayout,
  onFillStations,
  onOpenRmgImport,
  exportScaleDraft,
  onExportScaleChange,
  previewPane,
  downloadBar,
}: WorkspaceTabsProps) => {
  const dispatch = useAppDispatch();
  const insertStationRow = useStationInsertion();
  const [activeStep, setActiveStep] = useState(0);
  const maxStep = isMobileLayout ? 3 : 2;
  const currentStep = Math.min(activeStep, maxStep);
  const stepLabels = isMobileLayout
    ? ['站点列表', '线路参数', '显示与导出', '预览']
    : ['站点列表', '线路参数', '显示与导出'];

  useEffect(() => {
    if (!isMobileLayout && activeStep > 2) {
      setActiveStep(2);
    }
  }, [activeStep, isMobileLayout]);

  const renderStepNav = () => (
    <div className="carbon-step-nav">
      {currentStep > 0 ? (
        <Button
          kind="tertiary"
          className="carbon-step-nav__button carbon-step-nav__button--prev"
          onClick={() => setActiveStep(currentStep - 1)}
        >
          <span className="carbon-step-nav__text">
            <span>上一步</span>
            <span>{stepLabels[currentStep - 1]}</span>
          </span>
        </Button>
      ) : (
        <span aria-hidden="true" />
      )}
      {currentStep < maxStep ? (
        <Button
          kind="tertiary"
          className="carbon-step-nav__button carbon-step-nav__button--next"
          onClick={() => setActiveStep(currentStep + 1)}
        >
          <span
            className="carbon-step-nav__text"
            style={{ inlineSize: '100%', textAlign: 'end' }}
          >
            <span>下一步</span>
            <span>{stepLabels[currentStep + 1]}</span>
          </span>
        </Button>
      ) : (
        <span aria-hidden="true" />
      )}
    </div>
  );
  return (
    <div className="carbon-column-main">
      <div className="carbon-tabs-shell">
        {currentStep === 0 ? (
          <div className="carbon-tab-actions" role="group" aria-label="站点列表操作">
            <StationAddMenu onInsert={insertStationRow} />
            <IconButton
              label="反转列表"
              kind="ghost"
              size="lg"
              align="bottom-end"
              onClick={() => {
                startTransition(() => {
                  dispatch(reverseStnList());
                });
              }}
            >
              <ArrowsVertical size={20} />
            </IconButton>
          </div>
        ) : null}
        <Tabs
          selectedIndex={currentStep}
          onChange={({ selectedIndex }) => setActiveStep(selectedIndex)}
        >
          <TabList aria-label="编辑步骤" iconSize="lg" className="carbon-step-tabs">
            <IconTab label="站点列表">
              <List size={20} />
            </IconTab>
            <IconTab label="线路参数">
              <SettingsAdjust size={20} />
            </IconTab>
            <IconTab label="显示与导出">
              <View size={20} />
            </IconTab>
            {isMobileLayout ? (
              <IconTab label="预览">
                <Screen size={20} />
              </IconTab>
            ) : null}
          </TabList>
          <TabPanels>
            <TabPanel>
              <Stack gap={5}>
                <div className="carbon-station-fill-hint">
                  <p className="cds--type-body-compact-01">
                    你可以在顶端搜索并导入南京地铁现有及未来线网线路
                  </p>
                  <CarbonLineSearch
                    onFill={onFillStations}
                    className="carbon-line-search--mobile"
                  />
                </div>
                <div className="carbon-rmg-import-hint">
                  <p className="cds--type-body-compact-01">
                    你还可以导入 Railmapgen RMG（不是 RMP）存档：
                  </p>
                  <Button
                    kind="tertiary"
                    size="sm"
                    disabled={!KYURI_RMG_IFRAME_ORIGIN}
                    title={
                      !KYURI_RMG_IFRAME_ORIGIN
                        ? 'RMG 转换窗口未配置，无法使用此选项'
                        : undefined
                    }
                    onClick={onOpenRmgImport}
                  >
                    导入 RMG 存档
                  </Button>
                </div>
                <div className="carbon-station-table-scroll">
                  <StationTableHost />
                </div>
              </Stack>
              {renderStepNav()}
            </TabPanel>

            <TabPanel>
              <CarbonGeneratorSettings
                exportScaleDraft={exportScaleDraft}
                onExportScaleChange={onExportScaleChange}
                page="line"
              />
              {renderStepNav()}
            </TabPanel>

            <TabPanel>
              <Stack gap={7}>
                <CarbonGeneratorSettings
                  exportScaleDraft={exportScaleDraft}
                  onExportScaleChange={onExportScaleChange}
                  page="display"
                />
                <section className="carbon-section carbon-export-section" aria-label="检查与导出">
                  <p className="cds--type-body-compact-01">
                    预览与下载在右栏。桌面端右栏始终可见；移动端在第四步显示预览。
                  </p>
                </section>
              </Stack>
              {renderStepNav()}
            </TabPanel>

            {isMobileLayout ? (
              <TabPanel>
                {currentStep === 3 ? (
                  <>
                    <div className="carbon-mobile-preview">{previewPane}</div>
                    {downloadBar}
                    {renderStepNav()}
                  </>
                ) : null}
              </TabPanel>
            ) : null}
          </TabPanels>
        </Tabs>
      </div>
    </div>
  );
};

type AppDiagnostic = Readonly<{
  title: string;
  message: string;
  rawWorkspace?: string;
}>;

const AppShell = ({ themeMode, onToggleTheme }: AppCarbonProps) => {
  const dispatch = useAppDispatch();
  const idColor = useAppSelector(selectIdColor);
  useLineThemePalette(idColor);
  const canUndo = useAppSelector(selectCanUndo);
  const canRedo = useAppSelector(selectCanRedo);
  const autoFillNjmetroLineColor = useAppSelector(selectAutoFillNjmetroLineColor);

  const { defaultLayout, onLayoutChanged } = useDefaultLayout({
    id: 'njmetro-workspace-columns',
    panelIds: ['workspace-left', 'workspace-preview'],
    onlySaveAfterUserInteractions: true,
    storage: typeof window === 'undefined' ? undefined : window.localStorage,
  });
  const syncControlDraftsFromGenerator = useGeneratorDraftSync();
  const [isAboutOpen, setIsAboutOpen] = useState(false);
  const [isLegacyAutosaveOpen, setIsLegacyAutosaveOpen] = useState(false);
  const [appDiagnostic, setAppDiagnostic] = useState<AppDiagnostic | null>(null);

  useEffect(() => {
    const onDiagnostic = (event: Event) => {
      const detail = (event as CustomEvent<SvgLayoutDiagnostic>).detail;
      setAppDiagnostic({
        title: '吊板布局异常',
        message: detail.message,
      });
    };

    window.addEventListener(SVG_LAYOUT_DIAGNOSTIC_EVENT, onDiagnostic);
    return () => window.removeEventListener(SVG_LAYOUT_DIAGNOSTIC_EVENT, onDiagnostic);
  }, []);
  const [kyuriRmgModal, setKyuriRmgModal] = useState<null | { mode: 'import' | 'export' }>(null);
  const [kyuriRmgOpen, setKyuriRmgOpen] = useState(false);
  const [kyuriMetroStudioOpen, setKyuriMetroStudioOpen] = useState(false);

  const [isMobileLayout, setIsMobileLayout] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(max-width: 768px)').matches,
  );

  useEffect(() => {
    const mediaQuery = window.matchMedia('(max-width: 768px)');
    const syncLayout = () => setIsMobileLayout(mediaQuery.matches);

    syncLayout();
    mediaQuery.addEventListener('change', syncLayout);
    return () => mediaQuery.removeEventListener('change', syncLayout);
  }, []);


  const [isOverlayOpen, setIsOverlayOpen] = useState(false);

  useEffect(() => {
    const sync = () => {
      setIsOverlayOpen(
        document.body.classList.contains('cds--body--with-modal-open') ||
          Boolean(
            document.querySelector(
              '.cds--modal.is-visible, dialog[open], .c4p--side-panel__overlay',
            ),
          ),
      );
    };

    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.body, {
      attributes: true,
      attributeFilter: ['class', 'open'],
      childList: true,
      subtree: true,
    });
    return () => observer.disconnect();
  }, []);

  const [exportScaleDraft, setExportScaleDraft] = useState('1');
  const exportHeight = Math.max(1, Math.round(DEFAULT_EXPORT_HEIGHT * parseExportScale(exportScaleDraft)));

  const workspace = useGeneratorWorkspaceActions({
    getGenerator: () => store.getState().generator.present,
    syncControlDraftsFromGenerator,
  });

  useEffect(() => {
    writeAppPreferences({ autoFillNjmetroLineColor });
  }, [autoFillNjmetroLineColor]);

  const applyHistoryNavigation = (navigate: () => void) => {
    const preferredId = store.getState().generator.present.currentStnId;
    navigate();
    const present = store.getState().generator.present;
    const nextId = resolvePreferredCurrentStationId(present.stnList, preferredId);

    if (present.currentStnId !== nextId) {
      dispatch(setCurrentStation(nextId));
    }

    queueMicrotask(() => syncControlDraftsFromGenerator(store.getState().generator.present));
  };

  const applyUndo = () => {
    applyHistoryNavigation(() => {
      dispatch(UndoActionCreators.undo());
    });
  };

  const applyRedo = () => {
    applyHistoryNavigation(() => {
      dispatch(UndoActionCreators.redo());
    });
  };


  useEffect(() => {
    const persisted = readPersistedWorkspace();

    if (persisted.status === 'ok') {
      syncControlDraftsFromGenerator(persisted.state);
      startTransition(() => {
        dispatch(restoreGeneratorState(persisted.state));
        dispatch(UndoActionCreators.clearHistory());
      });
    }

    const debugCase = getDebugCase();

    if (debugCase === 'workspace-invalid') {
      const raw = JSON.stringify({ version: 1, state: { stnList: [{ id: 'broken' }] } });
      const invalid = parsePersistedWorkspace(raw);

      if (invalid.status === 'invalid') {
        backupPersistedWorkspaceRaw(invalid.raw);
        setAppDiagnostic({
          title: '工作区数据无法读取（调试）',
          message: invalid.reason,
          rawWorkspace: invalid.raw,
        });
      }
    } else if (persisted.status === 'invalid') {
      backupPersistedWorkspaceRaw(persisted.raw);
      setAppDiagnostic({
        title: '工作区数据无法读取',
        message: persisted.reason,
        rawWorkspace: persisted.raw,
      });
    }

    let saveTimer: number | null = null;

    const saveNow = () => {
      if (saveTimer !== null) {
        window.clearTimeout(saveTimer);
        saveTimer = null;
      }

      writePersistedWorkspace(store.getState().generator.present);
    };

    const unsubscribe = store.subscribe(() => {
      if (saveTimer !== null) {
        window.clearTimeout(saveTimer);
      }

      saveTimer = window.setTimeout(saveNow, 200);
    });

    window.addEventListener('pagehide', saveNow);

    return () => {
      unsubscribe();
      window.removeEventListener('pagehide', saveNow);

      if (saveTimer !== null) {
        window.clearTimeout(saveTimer);
      }
    };
    // 只在首屏恢复一次并建立持久化订阅。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 全局仅保留撤销/重做快捷键；Esc 一律由 Carbon 弹层（只关最上层）与局部控件自行处理，
  // 避免“窗口级 Esc 链 + 弹层栈 Esc”同时作用导致一次关两层（§6.1）。
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isEditingTextTarget(event.target)) {
        return;
      }

      handleUndoRedoShortcut(event, canUndo, canRedo, applyUndo, applyRedo);
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canRedo, canUndo]);



  const legacyAutosave = isLegacyAutosaveOpen ? readLegacyAutosave() : null;

  const downloadLegacyAutosave = async () => {
    const { entries, settings } = readLegacyAutosave();

    if (entries.length === 0) {
      return;
    }

    const { default: JSZip } = await import('jszip');
    const zip = new JSZip();
    if (settings) {
      zip.file('autosave-settings.json', JSON.stringify(settings, null, 2));
    }
    entries.forEach((entry) => {
      const date = new Date(entry.savedAt);
      const timestamp = Number.isNaN(date.getTime())
        ? String(entry.savedAt)
        : date.toISOString().replace(/[:.]/g, '-');
      const summary = entry.summary
        .trim()
        .replace(/[\\/:*?"<>|\s]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 60) || '自动保存';
      const baseName = timestamp + '_' + summary;
      zip.file(baseName + '.yaml', entry.yaml);
      zip.file(
        baseName + '.json',
        JSON.stringify({ savedAt: entry.savedAt, summary: entry.summary }, null, 2),
      );
    });
    const blob = await zip.generateAsync({ type: 'blob' });
    triggerBlobDownload(blob, 'njmetro-legacy-autosave.zip');
    setIsLegacyAutosaveOpen(false);
  };

  const downloadDiagnostic = () => {
    if (!appDiagnostic) {
      return;
    }

    const payload = {
      createdAt: new Date().toISOString(),
      reason: appDiagnostic.message,
      rawWorkspace: appDiagnostic.rawWorkspace ?? null,
      currentState: store.getState().generator.present,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    triggerBlobDownload(blob, 'njmetro-diagnostic-' + Date.now() + '.json');
    setAppDiagnostic(null);
  };

  const downloadBar = (
    <CarbonDownloadBar
      exportHeight={exportHeight}
      className="carbon-download-bar--floating"
    />
  );
  return (
    <FontStatusProvider>
    <PreviewRuntimeProvider>
    <PreviewSelectionProvider>
    <main className="carbon-app">
      <CarbonTopbar
        canUndo={canUndo}
        canRedo={canRedo}
        themeMode={themeMode}
        onUndo={applyUndo}
        onRedo={applyRedo}
        onNew={() => workspace.setIsNewProjectConfirmOpen(true)}
        onDownloadYaml={workspace.handleExportStationYaml}
        onYamlFileChange={workspace.handleYamlFileChange}
        onOpenRmgImport={() => {
          setKyuriRmgModal({ mode: 'import' });
          setKyuriRmgOpen(true);
        }}
        onOpenRmgExport={() => {
          setKyuriRmgModal({ mode: 'export' });
          setKyuriRmgOpen(true);
        }}
        onOpenMetroStudioImport={() => setKyuriMetroStudioOpen(true)}
        onFillStations={workspace.requestBuiltinStationOverwrite}
        onOpenAbout={() => setIsAboutOpen(true)}
        onOpenLegacyAutosave={() => setIsLegacyAutosaveOpen(true)}
        onToggleTheme={onToggleTheme}
      />

      <div className="carbon-main">
        <Group
          orientation="horizontal"
          defaultLayout={defaultLayout}
          onLayoutChanged={onLayoutChanged}
          disabled={isOverlayOpen}
          className="carbon-columns"
        >
          <Panel id="workspace-left" defaultSize={688} minSize={360}>
          <WorkspaceTabs
            isMobileLayout={isMobileLayout}
            onFillStations={workspace.requestBuiltinStationOverwrite}
            onOpenRmgImport={() => {
              setKyuriRmgModal({ mode: 'import' });
              setKyuriRmgOpen(true);
            }}
            exportScaleDraft={exportScaleDraft}
            onExportScaleChange={setExportScaleDraft}
            previewPane={<PreviewHost />}
            downloadBar={isMobileLayout ? downloadBar : null}
          />          </Panel>
          <Separator className="carbon-split-handle" />
          <Panel id="workspace-preview" minSize={320} className="carbon-preview-panel">
            {!isMobileLayout ? <PreviewHost /> : null}
          </Panel>
        </Group>
        {!isMobileLayout ? downloadBar : null}
      </div>

      <CarbonConfirmDialog
        id="legacy-autosave-dialog"
        open={isLegacyAutosaveOpen}
        title="旧版自动保存存档"
        confirmText="下载存档"
        cancelText="关闭"
        confirmDisabled={!legacyAutosave || legacyAutosave.entries.length === 0}
        onCancel={() => setIsLegacyAutosaveOpen(false)}
        onConfirm={downloadLegacyAutosave}
      >
        {legacyAutosave && legacyAutosave.entries.length > 0 ? (
          <>
            <span>{'发现 ' + legacyAutosave.entries.length + ' 条旧版自动保存记录。'}</span>
            <br />
            <span>
              {'最新记录：' + new Date(legacyAutosave.entries[0].savedAt).toLocaleString() + '。'}
            </span>
            <br />
            <span>
              下载后会得到包含 YAML 快照与设置的 ZIP 存档，可在新版中逐个导入。
            </span>
          </>
        ) : (
          <span>当前设备没有旧版自动保存记录。</span>
        )}
      </CarbonConfirmDialog>

      <CarbonConfirmDialog
        id={OVERLAY_IDS.diagnostic}
        open={appDiagnostic !== null}
        title={appDiagnostic?.title ?? '数据异常'}
        confirmText="下载当前状态"
        cancelText="关闭"
        onCancel={() => setAppDiagnostic(null)}
        onConfirm={downloadDiagnostic}
      >
        <span>{appDiagnostic?.message ?? ''}</span>
        <br />
        <span>
          可下载当前工作区的 JSON 状态文件，附到{' '}
          <Link href={githubIssuesUrl} target="_blank" rel="noreferrer">
            GitHub issue
          </Link>{' '}
          中帮助我们定位问题。
        </span>
      </CarbonConfirmDialog>

      <CarbonConfirmDialog
        id={OVERLAY_IDS.newProjectConfirm}
        open={workspace.isNewProjectConfirmOpen}
        title="确认新建"
        confirmText="新建"
        danger
        onCancel={workspace.dismissNewProject}
        onConfirm={workspace.confirmNewProject}
      >
        新建存档将清空当前路线，并覆盖浏览器中的自动存档。此操作无法撤销。
      </CarbonConfirmDialog>

      <CarbonConfirmDialog
        id={OVERLAY_IDS.yamlImportConfirm}
        open={workspace.isYamlImportConfirmOpen}
        title="确认导入 YAML"
        confirmText="继续"
        danger
        onCancel={workspace.dismissYamlImport}
        onConfirm={workspace.confirmYamlStationImport}
      >
        导入将覆盖当前站点列表、线路编号、标识色、线路编号字体色与生成设置（总长、方向等），并清空撤销历史，无法撤销至导入前。
      </CarbonConfirmDialog>

      <CarbonConfirmDialog
        id={OVERLAY_IDS.yamlImportError}
        open={workspace.yamlImportError !== null}
        title="YAML 导入失败"
        cancelText=""
        confirmText="知道了"
        onCancel={workspace.dismissYamlError}
        onConfirm={workspace.dismissYamlError}
      >
        {workspace.yamlImportError ?? ''}
      </CarbonConfirmDialog>

      <CarbonConfirmDialog
        id={OVERLAY_IDS.overwriteStations}
        open={workspace.isOverwriteStationsConfirmOpen}
        title="确认替换站点列表"
        confirmText="替换"
        danger
        onCancel={workspace.dismissOverwriteStations}
        onConfirm={workspace.confirmBuiltinStationOverwrite}
      >
        {workspace.pendingBuiltinFill
          ? `将当前站点列表替换为“${workspace.pendingBuiltinFill.label ?? workspace.pendingBuiltinFill.lineId}”的预设。此操作会覆盖当前列表，并清空撤销历史。`
          : '此操作将会覆盖站点列表，并清空撤销历史。'}
      </CarbonConfirmDialog>

      <CarbonConfirmDialog
        id={OVERLAY_IDS.undeterminedTrainTypeNotice}
        open={workspace.isUndeterminedTrainTypeNoticeOpen}
        title="编组未定"
        cancelText=""
        confirmText="知道了"
        onCancel={workspace.dismissUndeterminedTrainTypeNotice}
        onConfirm={workspace.dismissUndeterminedTrainTypeNotice}
      >
        简办视频中编组未定，已填充站点但未更改车型。
      </CarbonConfirmDialog>
      {kyuriRmgModal ? (
        <CarbonKyuriRmgDialog
          open={kyuriRmgOpen}
          mode={kyuriRmgModal.mode}
          baseUrl={KYURI_RMG_IFRAME_ORIGIN}
          kyuriYamlForExport={serializeRailmapYaml(store.getState().generator.present)}
          onClose={() => setKyuriRmgOpen(false)}
          onExited={() => setKyuriRmgModal(null)}
          onImportedYaml={(yaml) => {
            workspace.applyYamlTextForImport(yaml);
            setKyuriRmgOpen(false);
          }}
        />
      ) : null}

      <CarbonKyuriMetroStudioDialog
        open={kyuriMetroStudioOpen}
        baseUrl={KYURI_METRO_STUDIO_IFRAME_ORIGIN}
        onClose={() => setKyuriMetroStudioOpen(false)}
        onImportedYaml={(yaml) => {
          workspace.applyYamlTextForImport(yaml);
          setKyuriMetroStudioOpen(false);
        }}
      />


      <CarbonAboutDialog open={isAboutOpen} onClose={() => setIsAboutOpen(false)} />
    </main>
    </PreviewSelectionProvider>
    </PreviewRuntimeProvider>
    </FontStatusProvider>
  );
}


























export default function AppCarbon(props: AppCarbonProps) {
  return (
    <GeneratorDraftsProvider>
      <AppShell {...props} />
    </GeneratorDraftsProvider>
  );
}


