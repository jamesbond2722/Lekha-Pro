import React from 'react';
import { FixedAssetScheduleContainer } from '../fixedAssets/FixedAssetScheduleContainer';

/**
 * Drop-in replacement for legacy manual FixedAssetsRegisterSection inside
 * TDS, TCS & Income Tax Center -> Fixed Assets Depreciation.
 */
export const TaxCenterFixedAssetsTab: React.FC = () => {
  return <FixedAssetScheduleContainer />;
};
