import { createTranslator, type Catalogs } from '@salesforce/metadata-core-sdk/i18n';

/**
 * Permission-set plugin chrome strings, bundled per locale. Only UI chrome lives
 * here — permission set names, descriptions, object/field/permission values and
 * the license value are user- or org-owned and are always shown as written.
 *
 * The French/German/Spanish/Japanese values are UNREVIEWED drafts pending the
 * Localization team's translation pass.
 */
export const permissionSetCatalogs: Catalogs = {
  en: {
    'empty.noData': 'No permission set data available',
    'nav.goToTop': 'Go to top',
    'search.clear': 'Clear search',
    'header.kicker': 'Permission Set',
    'header.license': 'License:',
    'session.activated': 'Session activated',
    'session.info':
      'Session-based permission set. Dormant until a session activates it (via Apex or Flow). Assignment alone doesn’t grant access; permissions apply only while that session is active, and end when it does.',
  },
  fr: {
    'empty.noData': 'Aucune donnée de jeu d’autorisations disponible',
    'nav.goToTop': 'Aller en haut',
    'search.clear': 'Effacer la recherche',
    'header.kicker': 'Jeu d’autorisations',
    'header.license': 'Licence :',
    'session.activated': 'Session activée',
    'session.info':
      'Jeu d’autorisations basé sur la session. Inactif jusqu’à ce qu’une session l’active (via Apex ou Flow). L’affectation seule n’accorde pas l’accès ; les autorisations ne s’appliquent que pendant que cette session est active.',
  },
  de: {
    'empty.noData': 'Keine Berechtigungssatzdaten verfügbar',
    'nav.goToTop': 'Nach oben',
    'search.clear': 'Suche löschen',
    'header.kicker': 'Berechtigungssatz',
    'header.license': 'Lizenz:',
    'session.activated': 'Sitzung aktiviert',
    'session.info':
      'Sitzungsbasierter Berechtigungssatz. Inaktiv, bis eine Sitzung ihn aktiviert (über Apex oder Flow). Die Zuweisung allein gewährt keinen Zugriff; die Berechtigungen gelten nur, solange diese Sitzung aktiv ist.',
  },
  es: {
    'empty.noData': 'No hay datos del conjunto de permisos disponibles',
    'nav.goToTop': 'Ir arriba',
    'search.clear': 'Borrar búsqueda',
    'header.kicker': 'Conjunto de permisos',
    'header.license': 'Licencia:',
    'session.activated': 'Sesión activada',
    'session.info':
      'Conjunto de permisos basado en sesión. Inactivo hasta que una sesión lo active (mediante Apex o Flow). La asignación por sí sola no concede acceso; los permisos solo se aplican mientras esa sesión esté activa.',
  },
  ja: {
    'empty.noData': '権限セットのデータがありません',
    'nav.goToTop': 'トップへ',
    'search.clear': '検索をクリア',
    'header.kicker': '権限セット',
    'header.license': 'ライセンス:',
    'session.activated': 'セッションが有効',
    'session.info':
      'セッションベースの権限セット。セッション（Apex または Flow 経由）によって有効化されるまで休止状態です。割り当てだけではアクセス権は付与されず、権限はそのセッションが有効な間のみ適用されます。',
  },
};

export const PERMISSION_SET_KEYS = Object.keys(permissionSetCatalogs.en) as readonly PermissionSetMessageKey[];
export type PermissionSetMessageKey = keyof typeof permissionSetCatalogs.en;

export const t = createTranslator(permissionSetCatalogs) as (
  key: PermissionSetMessageKey,
  params?: Record<string, string | number>,
) => string;
