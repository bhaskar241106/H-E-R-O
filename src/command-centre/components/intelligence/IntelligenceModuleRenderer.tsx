import React from 'react';
import { IntelligenceModuleId } from '../../config/intelligenceModules';
import { DistrictSummary, Incident, User } from '../../types/heroTypes';
import { DamBreakIntelligence } from './DamBreakIntelligence';
import { FlashFloodIntelligence } from './FlashFloodIntelligence';
import { HeatwaveIntelligence } from './HeatwaveIntelligence';
import { RainfallIntelligence } from './RainfallIntelligence';
import { UrbanFloodIntelligence } from './UrbanFloodIntelligence';
import { LandslideIntelligence } from './LandslideIntelligence';

interface IntelligenceModuleRendererProps {
  moduleId: IntelligenceModuleId;
  districts?: DistrictSummary[];
  officers?: User[];
  incidents?: Incident[];
}

export const IntelligenceModuleRenderer: React.FC<IntelligenceModuleRendererProps> = ({
  moduleId,
  districts = [],
  officers = [],
  incidents = [],
}) => {
  switch (moduleId) {
    case 'dam_break':
      return <DamBreakIntelligence />;
    case 'flash_flood':
      return <FlashFloodIntelligence />;
    case 'heatwave':
      return <HeatwaveIntelligence districts={districts} officers={officers} />;
    case 'rainfall_ews':
      return <RainfallIntelligence incidents={incidents} />;
    case 'urban_flood':
      return <UrbanFloodIntelligence incidents={incidents} />;
    case 'landslide':
      return (
        <LandslideIntelligence
          districts={districts}
          officers={officers}
          incidents={incidents}
        />
      );
    default:
      return null;
  }
};
