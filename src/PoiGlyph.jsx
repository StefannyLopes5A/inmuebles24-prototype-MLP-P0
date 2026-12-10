import React from 'react';
import {poiIconUrl} from './poiCategories.js';

export function PoiGlyph({category, className = 'poi-glyph'}) {
  return <span className={className} style={{'--poi-icon': `url("${poiIconUrl(category)}")`}} aria-hidden="true"/>;
}
