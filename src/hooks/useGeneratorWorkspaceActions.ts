import { startTransition, useState, type ChangeEvent } from 'react';
import { getBuiltinJianbanStationsByLineId } from '../builtinJianbanLineStations';
import { getBuiltinOpenedStationsByLineId } from '../builtinOpenedLineStations';
import { getBuiltinOpenedYamlPreset } from '../builtinOpenedYamlPresets';
import type { BuiltinStationNetwork } from '../features/builtinStationNetwork';
import { writePersistedWorkspace } from '../features/workspacePersistence';
import { builtinLineToGeneratorState, railmapImportToGeneratorState } from '../features/generatorImport';
import {
  getEmptyGeneratorState,
  restoreGeneratorState,
  type GeneratorState,
} from '../features/generatorSlice';
import { useAppDispatch } from '../hooks';
import { isUndeterminedTrainTypeLineId } from '../njmetroLineTrainTypes';
import { parseRailmapYaml, serializeRailmapYaml, type RailmapYamlImport } from '../stationListYaml';
import { UndoActionCreators } from '../store';

type UseGeneratorWorkspaceActionsParams = {
  getGenerator: () => GeneratorState;
  syncControlDraftsFromGenerator: (state: GeneratorState) => void;
};

export function useGeneratorWorkspaceActions({
  getGenerator,
  syncControlDraftsFromGenerator,
}: UseGeneratorWorkspaceActionsParams) {
  const dispatch = useAppDispatch();

  const [isOverwriteStationsConfirmOpen, setIsOverwriteStationsConfirmOpen] = useState(false);
  const [pendingBuiltinFill, setPendingBuiltinFill] = useState<{
    network: BuiltinStationNetwork;
    lineId: string;
    label?: string;
  } | null>(null);
  const [isNewProjectConfirmOpen, setIsNewProjectConfirmOpen] = useState(false);
  const [isYamlImportConfirmOpen, setIsYamlImportConfirmOpen] = useState(false);
  const [pendingRailmapImport, setPendingRailmapImport] = useState<RailmapYamlImport | null>(null);
  const [yamlImportError, setYamlImportError] = useState<string | null>(null);
  const [isUndeterminedTrainTypeNoticeOpen, setIsUndeterminedTrainTypeNoticeOpen] = useState(false);

  const applyRestoredState = (nextState: GeneratorState) => {
    syncControlDraftsFromGenerator(nextState);
    writePersistedWorkspace(nextState);
    startTransition(() => {
      dispatch(restoreGeneratorState(nextState));
      dispatch(UndoActionCreators.clearHistory());
    });
  };


  const handleExportStationYaml = () => {
    const yml = serializeRailmapYaml(getGenerator());
    const blob = new Blob([yml], { type: 'text/yaml;charset=utf-8' });
    const objectUrl = window.URL.createObjectURL(blob);
    const downloadLink = document.createElement('a');

    downloadLink.href = objectUrl;
    downloadLink.download = 'railmap.nanjing-railmap.yaml';
    document.body.append(downloadLink);
    downloadLink.click();
    downloadLink.remove();
    window.URL.revokeObjectURL(objectUrl);
  };

  const applyYamlTextForImport = (text: string) => {
    const result = parseRailmapYaml(text, getGenerator());

    if (!result.ok) {
      setYamlImportError(result.message);
      return;
    }

    setPendingRailmapImport(result.data);
    setIsYamlImportConfirmOpen(true);
  };

  const handleYamlFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';

    if (!file) {
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      applyYamlTextForImport(String(reader.result ?? ''));
    };

    reader.onerror = () => {
      setYamlImportError('读取文件失败。');
    };

    reader.readAsText(file, 'UTF-8');
  };

  const confirmYamlStationImport = () => {
    if (!pendingRailmapImport) {
      return;
    }

    setIsYamlImportConfirmOpen(false);
    setPendingRailmapImport(null);
    applyRestoredState(railmapImportToGeneratorState(pendingRailmapImport, getGenerator()));
  };

  const requestBuiltinStationOverwrite = (
    network: BuiltinStationNetwork,
    lineId: string,
    label?: string,
  ) => {
    setPendingBuiltinFill({ network, lineId, label });
    setIsOverwriteStationsConfirmOpen(true);
  };

  const confirmBuiltinStationOverwrite = () => {
    setIsOverwriteStationsConfirmOpen(false);

    if (!pendingBuiltinFill) {
      return;
    }

    const { network, lineId } = pendingBuiltinFill;
    setPendingBuiltinFill(null);

    if (network === 'opened') {
      const yamlPreset = getBuiltinOpenedYamlPreset(lineId);
      if (yamlPreset) {
        const result = parseRailmapYaml(yamlPreset.yaml, getGenerator());
        if (!result.ok) {
          setYamlImportError(result.message);
          return;
        }
        applyRestoredState(railmapImportToGeneratorState(result.data, getGenerator()));
        return;
      }
    }

    const builtinStations =
      network === 'opened'
        ? getBuiltinOpenedStationsByLineId(lineId)
        : getBuiltinJianbanStationsByLineId(lineId);

    if (!builtinStations) {
      return;
    }

    applyRestoredState(builtinLineToGeneratorState(lineId, builtinStations, getGenerator(), network));

    if (isUndeterminedTrainTypeLineId(lineId)) {
      setIsUndeterminedTrainTypeNoticeOpen(true);
    }
  };


  const confirmNewProject = () => {
    setIsNewProjectConfirmOpen(false);
    applyRestoredState(getEmptyGeneratorState());
  };


  return {
    isOverwriteStationsConfirmOpen,
    pendingBuiltinFill,
    isNewProjectConfirmOpen,
    setIsNewProjectConfirmOpen,
    isYamlImportConfirmOpen,
    yamlImportError,
    setYamlImportError,
    isUndeterminedTrainTypeNoticeOpen,
    handleExportStationYaml,
    applyYamlTextForImport,
    handleYamlFileChange,
    confirmYamlStationImport,
    requestBuiltinStationOverwrite,
    confirmBuiltinStationOverwrite,
    confirmNewProject,
    dismissNewProject: () => setIsNewProjectConfirmOpen(false),
    dismissYamlImport: () => {
      setIsYamlImportConfirmOpen(false);
      setPendingRailmapImport(null);
    },
    dismissOverwriteStations: () => {
      setIsOverwriteStationsConfirmOpen(false);
      setPendingBuiltinFill(null);
    },
    dismissYamlError: () => setYamlImportError(null),
    dismissUndeterminedTrainTypeNotice: () => setIsUndeterminedTrainTypeNoticeOpen(false),
  };
}
