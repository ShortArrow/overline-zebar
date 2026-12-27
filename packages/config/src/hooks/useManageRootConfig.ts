import { configService } from '../ConfigService';
import { defaultConfig } from '../defaults/default-config';
import { parseImportedConfig } from '../zod-types';
import { useConfigDispatch, useConfigState } from './useConfigContext';

export function useManageRootConfig() {
  const dispatch = useConfigDispatch();
  const state = useConfigState();

  const resetConfig = () => {
    configService.saveConfig(defaultConfig);
    dispatch({ type: 'LOAD_CONFIG', config: defaultConfig });
  };

  const exportConfig = () => {
    return JSON.stringify(state, null, 2);
  };

  const importConfig = (jsonString: string) => {
    const result = parseImportedConfig(jsonString);
    if (!result.success) {
      console.error('Config import failed:', result.error);
      return { success: false, error: result.error };
    }
    configService.saveConfig(result.data);
    dispatch({ type: 'LOAD_CONFIG', config: result.data });
    return { success: true };
  };

  return { resetConfig, exportConfig, importConfig };
}
