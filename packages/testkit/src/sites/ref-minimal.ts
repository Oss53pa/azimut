import type { SiteData } from '@azimut/core-model';

export const refMinimal: SiteData = {
  organization: {
    id: 'org-test-001',
    name: 'Test Organisation',
    slug: 'test-org',
  },
  site: {
    id: 'site-minimal-001',
    org_id: 'org-test-001',
    name: 'Site minimal',
    country_code: 'FR',
    timezone: 'Europe/Paris',
    // M01.S1 — repère site posé au premier calage : les deux nombres sont ceux de
    // `cal-*`, recopiés, et plus jamais modifiés.
    origin_x_m: 0,
    origin_y_m: 0,
    // N1.2 — les quatre sites de référence sont bilingues : la déclaration
    // dit ce qu'ils portent, elle ne le décide pas.
    active_langs: ['fr', 'en'],
    // D1.1 — altitude du niveau de référence. Valeur de synthèse.
    reference_elevation_m: 42.5,
  },
  // A5.8 — rattaché en socle au paquet d'essai du dépôt, `testkit/fixtures/
  // rules-packs/test-fixture`. Le pictogramme de sécurité du site vient de ce
  // paquet (A5.4) : sans rattachement, aucun site ne le verrait, et le site de
  // référence ne porterait pas le cas qu'il éprouve.
  rules_bindings: [
    { id: 'rb-min-base', rules_pack_id: 'rp-test-0001', role: 'base' },
  ],
  buildings: [
    {
      id: 'bldg-001',
      org_id: 'org-test-001',
      site_id: 'site-minimal-001',
      name: 'Bâtiment principal',
      independent_access: true,
      // N1.2 — un jour absent est fermé ; le dimanche n'est pas déclaré.
      opening_hours: {
        monday: [{ from: '08:00', to: '19:00' }],
        tuesday: [{ from: '08:00', to: '19:00' }],
        wednesday: [{ from: '08:00', to: '19:00' }],
        thursday: [{ from: '08:00', to: '19:00' }],
        friday: [{ from: '08:00', to: '19:00' }],
        saturday: [{ from: '09:00', to: '13:00' }],
      },
      default_edge_width_m: 1.4,
    },
  ],
  levels: [
    {
      id: 'lvl-001',
      org_id: 'org-test-001',
      building_id: 'bldg-001',
      name: 'Rez-de-chaussée',
      ordinal: 0,
      elevation_m: 0,
    },
  ],
  /**
   * A5.2 / N1.4 — un fond de plan calé par niveau. Sans lui, le niveau serait
   * signalé `CALIB.LEVEL_NOT_CALIBRATED` : le site de référence doit être
   * propre, c'est `refBroken` qui porte les cas en faute.
   */
  plan_sources: [
    {
      id: 'ps-min-001',
      org_id: 'org-test-001',
      level_id: 'lvl-001',
      storage_path: 'plans/site-minimal-001/lvl-001.png',
      media_type: 'image/png',
      content_kind: 'raster',
      uploaded_at: '2026-01-05T09:00:00.000Z',
    },
  ],
  plan_calibrations: [
    {
      id: 'cal-min-001',
      org_id: 'org-test-001',
      plan_source_id: 'ps-min-001',
      scale_m_per_px: 0.05,
      reference_distance_m: 10,
      rotation_deg: 0,
      calibrated_at: '2026-01-05T10:15:00.000Z',
    },
  ],
  footprints: [
    {
      id: 'fp-001',
      org_id: 'org-test-001',
      level_id: 'lvl-001',
      geometry: {
        vertices: [
          { x_m: 0, y_m: 0 },
          { x_m: 30, y_m: 0 },
          { x_m: 30, y_m: 20 },
          { x_m: 0, y_m: 20 },
        ],
      },
      kind: 'cell',
      unit_code: 'C-001',
    },
  ],
  volumes: [
    {
      id: 'vol-001',
      org_id: 'org-test-001',
      footprint_id: 'fp-001',
      base_elevation_m: 0,
      height_m: 3,
      material_key: 'concrete',
    },
  ],
  graph: {
    nodes: [
      {
        id: 'n-entrance',
        org_id: 'org-test-001',
        level_id: 'lvl-001',
        kind: 'entrance',
        position: { x_m: 15, y_m: 0 },
        label: 'Entrée',
      },
      {
        id: 'n-junction',
        org_id: 'org-test-001',
        level_id: 'lvl-001',
        kind: 'junction',
        position: { x_m: 15, y_m: 10 },
        label: 'Carrefour',
      },
      {
        id: 'n-dest-a',
        org_id: 'org-test-001',
        level_id: 'lvl-001',
        kind: 'destination_access',
        position: { x_m: 5, y_m: 15 },
        label: 'Accès A',
      },
      {
        id: 'n-dest-b',
        org_id: 'org-test-001',
        level_id: 'lvl-001',
        kind: 'destination_access',
        position: { x_m: 25, y_m: 15 },
        label: 'Accès B',
      },
      {
        id: 'n-dest-c',
        org_id: 'org-test-001',
        level_id: 'lvl-001',
        kind: 'destination_access',
        position: { x_m: 5, y_m: 5 },
        label: 'Accès C',
      },
      {
        id: 'n-dest-d',
        org_id: 'org-test-001',
        level_id: 'lvl-001',
        kind: 'destination_access',
        position: { x_m: 25, y_m: 5 },
        label: 'Accès D',
      },
    ],
    edges: [
      {
        id: 'e-01',
        org_id: 'org-test-001',
        from_node_id: 'n-entrance',
        to_node_id: 'n-junction',
        width_m: 2,
        slope_pct: 0,
        accessible: true,
        direction: 'both',
        evacuation_route: true,
        length_m: 10,
      },
      {
        id: 'e-02',
        org_id: 'org-test-001',
        from_node_id: 'n-junction',
        to_node_id: 'n-dest-a',
        width_m: 1.5,
        slope_pct: 0,
        accessible: true,
        direction: 'both',
        evacuation_route: false,
        length_m: 11.18,
      },
      {
        id: 'e-03',
        org_id: 'org-test-001',
        from_node_id: 'n-junction',
        to_node_id: 'n-dest-b',
        width_m: 1.5,
        slope_pct: 0,
        accessible: true,
        direction: 'both',
        evacuation_route: false,
        length_m: 11.18,
      },
      {
        id: 'e-04',
        org_id: 'org-test-001',
        from_node_id: 'n-junction',
        to_node_id: 'n-dest-c',
        width_m: 1.5,
        slope_pct: 0,
        accessible: true,
        direction: 'both',
        evacuation_route: false,
        length_m: 11.18,
      },
      {
        id: 'e-05',
        org_id: 'org-test-001',
        from_node_id: 'n-junction',
        to_node_id: 'n-dest-d',
        width_m: 1.5,
        slope_pct: 0,
        accessible: true,
        direction: 'both',
        evacuation_route: false,
        length_m: 11.18,
      },
    ],
    vertical_links: [],
    building_links: [],
  },
  categories: [
    {
      id: 'cat-office',
      org_id: 'org-test-001',
      sector_key: 'tertiary',
      code: 'office',
      parent_id: null,
    },
    {
      id: 'cat-restroom',
      org_id: 'org-test-001',
      sector_key: 'common',
      code: 'restroom',
      parent_id: null,
    },
  ],
  pictograms: [
    {
      id: 'picto-office-wayfinding',
      org_id: 'org-test-001',
      category_id: 'cat-office',
      source: 'internal',
      standard_ref: 'WF-001',
      svg_path: 'M10 10h20v20H10z',
      registry: 'wayfinding',
      function_key: null,
      rules_pack_id: null,
    },
    {
      id: 'picto-fire-exit-safety',
      org_id: 'org-test-001',
      category_id: 'cat-restroom',
      source: 'internal',
      standard_ref: 'SF-001',
      svg_path: 'M5 5l10 10M15 5L5 15',
      registry: 'safety',
      function_key: null,
      // A5.4 : un pictogramme de sécurité vient d'un paquet de règles, contrainte
      // en base (migration 0064). Rattaché au paquet d'essai du dépôt.
      rules_pack_id: 'rp-test-0001',
    },
  ],
  destinations: [
    {
      id: 'dest-a',
      org_id: 'org-test-001',
      footprint_id: 'fp-001',
      node_id: 'n-dest-a',
      category_id: 'cat-office',
      occupant_name: 'Bureau A',
      occupancy_status: 'occupied',
      display_priority: 1,
      // N1.2 / M01.S5 — occupant en cours : la sortie n'est pas connue.
      valid_from: '2026-01-01',
    },
    {
      id: 'dest-b',
      org_id: 'org-test-001',
      footprint_id: 'fp-001',
      node_id: 'n-dest-b',
      category_id: 'cat-office',
      occupant_name: 'Bureau B',
      occupancy_status: 'occupied',
      display_priority: 2,
      // N1.2 / M01.S5 — occupant en cours : la sortie n'est pas connue.
      valid_from: '2026-01-01',
    },
    {
      id: 'dest-c',
      org_id: 'org-test-001',
      footprint_id: 'fp-001',
      node_id: 'n-dest-c',
      category_id: 'cat-office',
      occupant_name: 'Bureau C',
      occupancy_status: 'vacant',
      display_priority: 3,
      // N1.2 / M01.S5 — occupant en cours : la sortie n'est pas connue.
      valid_from: '2026-01-01',
    },
    {
      id: 'dest-d',
      org_id: 'org-test-001',
      footprint_id: 'fp-001',
      node_id: 'n-dest-d',
      category_id: 'cat-office',
      occupant_name: 'Bureau D',
      occupancy_status: 'occupied',
      display_priority: 4,
      // N1.2 / M01.S5 — occupant en cours : la sortie n'est pas connue.
      valid_from: '2026-01-01',
    },
  ],
  destination_names: [
    { id: 'dn-a-fr', org_id: 'org-test-001', destination_id: 'dest-a', lang: 'fr', value: 'Bureau A' },
    { id: 'dn-a-en', org_id: 'org-test-001', destination_id: 'dest-a', lang: 'en', value: 'Office A' },
    { id: 'dn-b-fr', org_id: 'org-test-001', destination_id: 'dest-b', lang: 'fr', value: 'Bureau B' },
    { id: 'dn-b-en', org_id: 'org-test-001', destination_id: 'dest-b', lang: 'en', value: 'Office B' },
    { id: 'dn-c-fr', org_id: 'org-test-001', destination_id: 'dest-c', lang: 'fr', value: 'Bureau C' },
    { id: 'dn-c-en', org_id: 'org-test-001', destination_id: 'dest-c', lang: 'en', value: 'Office C' },
    { id: 'dn-d-fr', org_id: 'org-test-001', destination_id: 'dest-d', lang: 'fr', value: 'Bureau D' },
    { id: 'dn-d-en', org_id: 'org-test-001', destination_id: 'dest-d', lang: 'en', value: 'Office D' },
  ],
  travel_profiles: [
    {
      id: 'tp-standard',
      org_id: 'org-test-001',
      site_id: 'site-minimal-001',
      key: 'standard',
      name: 'Visiteur standard',
      excluded_edge_kinds: [],
      require_accessible: false,
      honor_hours: false,
    },
    // T-1.9 — les deux propriétés des profils se vérifient sur chaque site de
    // référence : le site porte donc les deux profils.
    {
      id: 'tp-accessible',
      org_id: 'org-test-001',
      site_id: 'site-minimal-001',
      key: 'accessible',
      name: 'Visiteur PMR',
      excluded_edge_kinds: [],
      require_accessible: true,
      honor_hours: false,
    },
    {
      id: 'tp-evacuation',
      org_id: 'org-test-001',
      site_id: 'site-minimal-001',
      key: 'evacuation',
      name: 'Évacuation',
      excluded_edge_kinds: ['elevator'],
      require_accessible: false,
      honor_hours: false,
    },
  ],
  support_types: [
    {
      id: 'stype-directional',
      org_id: 'org-test-001',
      key: 'directional',
      name: 'Panneau directionnel',
      face_count: 1,
      faces: [{ side: 'front', default_width_mm: 600, default_height_mm: 400 }],
    },
    {
      id: 'stype-totemic',
      org_id: 'org-test-001',
      key: 'totemic',
      name: 'Totem',
      face_count: 2,
      faces: [
        { side: 'front', default_width_mm: 400, default_height_mm: 1200 },
        { side: 'back', default_width_mm: 400, default_height_mm: 1200 },
      ],
    },
  ],
  supports: [],
  support_faces: [],
  content_blocks: [],
  support_versions: [],
  face_templates: [
    {
      id: 'ftpl-dir-front',
      org_id: 'org-test-001',
      support_type_key: 'directional',
      side: 'front',
      name: 'Directionnel standard',
      blocks: [
        {
          kind: 'header',
          ordinal: 0,
          region: { x_pct: 0, y_pct: 0, w_pct: 100, h_pct: 20 },
          config: {},
        },
        {
          kind: 'destination_list',
          ordinal: 1,
          region: { x_pct: 0, y_pct: 20, w_pct: 100, h_pct: 80 },
          config: {},
        },
      ],
    },
  ],
  parking_spaces: [],
};
