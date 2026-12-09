import { ENTITY } from '../config/entity';
import { Role } from './types';
import { resolveRoles, DEFAULT_ROLE_GROUPS } from './roles';
import {
  canAdministerService,
  canViewService,
  canWorkInService,
  contractState,
  isDeviceNumber,
  hiddenServiceNumbers,
  isHiddenServiceProject,
  isServiceProject,
  isSiteNumber,
  nextDeviceNumber,
  nextSiteNumber,
  serviceFolderPath,
  serviceFolderPlan,
  isSiteWideJob,
  siteDeletionProblem,
  jobDeletionProblem,
  canDeleteAnyInService,
  EMPTY_SCOPE,
  matchesScope,
  SITE_WIDE_FILTER,
  uniqueAttachmentName,
  requestDeletionProblem,
  siteNumberOfDevice,
  validateDeviceNumber,
  validateSiteNumber
} from './service';

describe('číslování Servisu', () => {
  it('lokalita je pětimístné číslo dělitelné deseti, zařízení ne', () => {
    expect(['10500', '10510', '10520'].map(isSiteNumber)).toEqual([true, true, true]);
    expect(['10501', '1050', '105000', 'abcde', '10515'].map(isSiteNumber)).toEqual([false, false, false, false, false]);
    expect(['10501', '10509', '10513'].map(isDeviceNumber)).toEqual([true, true, true]);
    expect(['10500', '10510', '1051'].map(isDeviceNumber)).toEqual([false, false, false]);
    expect(siteNumberOfDevice('10513')).toBe('10510');
    expect(siteNumberOfDevice('10501')).toBe('10500');
  });

  it('další lokalita po desítkách, první je 10500', () => {
    expect(nextSiteNumber([])).toBe('10500');
    expect(nextSiteNumber(['10500'])).toBe('10510');
    expect(nextSiteNumber(['10500', '10530', '10510'])).toBe('10540');
    expect(nextSiteNumber(['10501', 'xyz'])).toBe('10500'); // čísla zařízení se nepočítají
  });

  it('další zařízení v rozsahu lokality; plný rozsah vrátí undefined', () => {
    expect(nextDeviceNumber('10500', [])).toBe('10501');
    expect(nextDeviceNumber('10510', ['10511', '10512'])).toBe('10513');
    expect(nextDeviceNumber('10510', ['10511', '10513'])).toBe('10512'); // vyplní mezeru
    expect(nextDeviceNumber('10510', ['10511', '10512', '10513', '10514', '10515', '10516', '10517', '10518', '10519'])).toBeUndefined();
  });

  it('kontrola čísla lokality: formát a duplicita; vlastní číslo při úpravě projde', () => {
    expect(validateSiteNumber('10510', ['10500'])).toBe('');
    expect(validateSiteNumber('10515', [])).toMatch(/dělitelné deseti/);
    expect(validateSiteNumber('10500', ['10500'])).toMatch(/už existuje/);
    expect(validateSiteNumber('10500', ['10500'], '10500')).toBe('');
  });

  it('kontrola čísla zařízení: duplicita je chyba, mimo rozsah jen upozornění', () => {
    expect(validateDeviceNumber('10511', '10510', [])).toEqual({ error: '', warning: '' });
    expect(validateDeviceNumber('10511', '10510', ['10511']).error).toMatch(/už existuje/);
    expect(validateDeviceNumber('10520', '10510', []).error).toMatch(/nesmí být dělitelné deseti/);
    const out = validateDeviceNumber('10523', '10510', []);
    expect(out.error).toBe('');
    expect(out.warning).toMatch(/mimo rozsah lokality 10510/);
  });
});

describe('práva Servisu', () => {
  it('Servis vidí správce, dispečer, administrátor, vedení a čtenář; běžný PM, asistent, finance a jednatel ne', () => {
    expect([Role.SpravceServisu, Role.Dispecer, Role.Administrator, Role.Vedeni, Role.Ctenar].map((r) => canViewService([r]))).toEqual([true, true, true, true, true]);
    expect([Role.ProjektovyManazer, Role.AsistentPM, Role.Finance, Role.Jednatel].map((r) => canViewService([r]))).toEqual([false, false, false, false]);
  });
  it('pracovat smí správce, dispečer a administrátor; vedení jen čte', () => {
    expect([Role.SpravceServisu, Role.Dispecer, Role.Administrator].map((r) => canWorkInService([r]))).toEqual([true, true, true]);
    expect(canWorkInService([Role.Vedeni])).toBe(false);
    expect(canWorkInService([Role.Ctenar])).toBe(false);
  });
  it('lokality, zařízení, kontrolu a fakturaci spravuje jen správce servisu a administrátor, ne dispečer', () => {
    expect(canAdministerService([Role.SpravceServisu])).toBe(true);
    expect(canAdministerService([Role.Administrator])).toBe(true);
    expect(canAdministerService([Role.Dispecer])).toBe(false);
    expect(canAdministerService([Role.Vedeni])).toBe(false);
  });
  it('role se poznají podle SharePoint skupin', () => {
    const roles = resolveRoles(['PRM Správci servisu', 'PRM Dispečeři servisu'], DEFAULT_ROLE_GROUPS, false);
    expect(roles).toEqual(expect.arrayContaining([Role.SpravceServisu, Role.Dispecer]));
  });
  it('servisní projekt se pozná podle typu', () => {
    expect(isServiceProject({ projectType: 'Servis' })).toBe(true);
    expect(isServiceProject({ projectType: 'FVE' })).toBe(false);
    expect(isServiceProject({})).toBe(false);
  });
});

describe('skrytí servisních záznamů', () => {
  const projekty = [{ projectNumber: '26001', projectType: 'FVE' }, { projectNumber: '10501', projectType: 'Servis' }];
  it('uživatel bez práv Servisu servisní projekty nevidí, správce a administrátor ano', () => {
    expect(Array.from(hiddenServiceNumbers(projekty, [Role.ProjektovyManazer]))).toEqual(['10501']);
    expect(hiddenServiceNumbers(projekty, [Role.SpravceServisu]).size).toBe(0);
    expect(hiddenServiceNumbers(projekty, [Role.Administrator]).size).toBe(0);
  });
  it('když firma servis neschovává (SELATO), je typ „Servis“ běžná zakázka a nic se neschovává', () => {
    expect(isHiddenServiceProject({ projectType: 'Servis' }, false)).toBe(false);
    expect(hiddenServiceNumbers(projekty, [Role.ProjektovyManazer], false).size).toBe(0);
    expect(isHiddenServiceProject({ projectType: 'Servis' }, true)).toBe(true);
    expect(isHiddenServiceProject({ projectType: 'Výrobní automatizace' }, true)).toBe(false);
  });
  it('SELATO má schovávání servisu vypnuté', () => {
    expect(ENTITY.hideServiceProjects).toBe(false);
  });
});

describe('složky Servisu', () => {
  it('lokalita a zařízení pod kořenem Servisu', () => {
    expect(serviceFolderPath('General/02_SERVIS', { number: '10500', name: 'Mastířovice' })).toBe('General/02_SERVIS/10500 - Mastířovice');
    expect(serviceFolderPath('General/02_SERVIS', { number: '10500', name: 'Mastířovice' }, { number: '10501', name: 'Mastířovice I. FVE' })).toBe('General/02_SERVIS/10500 - Mastířovice/10501 - Mastířovice I. FVE');
  });
});

describe('servisní smlouva zařízení', () => {
  const today = new Date(2026, 9, 14);
  it('bez údajů, platí, brzy končí, vypršela', () => {
    expect(contractState({}, today)).toBe('bez');
    expect(contractState({ contractUrl: 'https://x' }, today)).toBe('platna');
    expect(contractState({ contractFrom: new Date(2026, 0, 1), contractTo: new Date(2027, 11, 31) }, today)).toBe('platna');
    expect(contractState({ contractTo: new Date(2026, 10, 20) }, today)).toBe('konci');
    expect(contractState({ contractTo: new Date(2026, 9, 13) }, today)).toBe('vyprsela');
    expect(contractState({ contractTo: new Date(2026, 9, 14) }, today)).toBe('konci'); // platí do konce dne
  });
});

describe('složky Servisu', () => {
  it('plán: lokalita s podsložkami, soubor uvnitř lokality s vlastními podsložkami', () => {
    const plan = serviceFolderPlan('General/02_SERVIS', { number: '10500', name: 'Mastířovice' }, { number: '10501', name: 'Mastířovice I. FVE' });
    expect(plan.rootSegments).toEqual(['General', '02_SERVIS']);
    expect(plan.siteFolder).toBe('10500 - Mastířovice');
    expect(plan.deviceFolder).toBe('10501 - Mastířovice I. FVE');
    expect(plan.siteSubfolders).toEqual(['01-Smlouva a podmínky', '02-Servisní požadavky', '03-Objednávky a faktury', '04-Dokumentace lokality', '05-Společné zásahy lokality']);
    expect(plan.deviceSubfolders).toEqual(['01-Plán údržby a revize', '02-Servisní listy', '03-Dokumentace souboru', '04-Objednávky a faktury']);
  });

  it('bez souboru jen lokalita; prázdný kořen = výchozí; nepovolené znaky v názvu se očistí', () => {
    const plan = serviceFolderPlan('', { number: '10510', name: 'Boršov: FVE/BESS' });
    expect(plan.rootSegments).toEqual(['OPERATIONS', '02_SERVIS']);
    expect(plan.deviceFolder).toBeUndefined();
    expect(plan.deviceSubfolders).toEqual([]);
    expect(plan.siteFolder).not.toMatch(/[:/]/);
  });
});

describe('list na celou lokalitu', () => {
  it('je to list, jehož číslo souboru je číslo lokality', () => {
    expect(isSiteWideJob({ siteNumber: '10500', deviceNumber: '10500' })).toBe(true);
    expect(isSiteWideJob({ siteNumber: '10500', deviceNumber: '10501' })).toBe(false);
  });
});

describe('smazání lokality', () => {
  it('prázdnou lokalitu jde smazat; s položkami ne a hlášení řekne proč', () => {
    expect(siteDeletionProblem('10520', [], [], [])).toBe('');
    expect(siteDeletionProblem('10520', [{ siteNumber: '10500' }], [{ siteNumber: '10500' }], [])).toBe('');
    const p = siteDeletionProblem('10500', [{ siteNumber: '10500' }, { siteNumber: '10500' }], [{ siteNumber: '10500' }], [{ siteNumber: '10500' }]);
    expect(p).toMatch(/2 souborů, 1 požadavků, 1 servisních listů/);
    expect(p).toMatch(/neaktivní/);
  });
});

describe('smazání požadavku', () => {
  it('požadavek bez listů jde smazat; s listy ne', () => {
    expect(requestDeletionProblem(1, [{ requestId: 2 }, {}])).toBe('');
    expect(requestDeletionProblem(1, [{ requestId: 1 }, { requestId: 1 }])).toMatch(/2 servisních listů/);
  });
});

describe('přílohy servisu', () => {
  it('stejný název dostane příponu _2, _3 a velikost písmen nerozhoduje', () => {
    expect(uniqueAttachmentName('foto.jpg', [])).toBe('foto.jpg');
    expect(uniqueAttachmentName('foto.jpg', ['foto.jpg'])).toBe('foto_2.jpg');
    expect(uniqueAttachmentName('foto.jpg', ['FOTO.JPG', 'foto_2.jpg'])).toBe('foto_3.jpg');
    expect(uniqueAttachmentName('bez-pripony', ['bez-pripony'])).toBe('bez-pripony_2');
  });
});

describe('mazání: administrátor smí vždy, vedení jen zrušené a nezpracované', () => {
  it('list: vedení zrušený a naplánovaný bez objednávky, administrátor i objednaný a k fakturaci', () => {
    expect(jobDeletionProblem({ status: 'Zrušeno' })).toBe('');
    expect(jobDeletionProblem({ status: 'Naplánováno' })).toBe('');
    expect(jobDeletionProblem({ status: 'Naplánováno', orderId: 5 })).toMatch(/jen administrátor/);
    expect(jobDeletionProblem({ status: 'K fakturaci' })).toMatch(/jen administrátor/);
    expect(jobDeletionProblem({ status: 'K fakturaci', invoiceId: 3 }, true)).toBe('');
  });

  it('požadavek: s listy v pokročilém stavu ho smaže jen administrátor', () => {
    const jobs = [{ requestId: 1, status: 'K fakturaci' }, { requestId: 1, status: 'Zrušeno' }];
    expect(requestDeletionProblem(1, jobs)).toMatch(/jen administrátor/);
    expect(requestDeletionProblem(1, jobs, true)).toBe('');
    expect(canDeleteAnyInService([Role.Administrator])).toBe(true);
    expect(canDeleteAnyInService([Role.Vedeni])).toBe(false);
  });
});

describe('filtr lokalita / soubor / priorita', () => {
  const item = { siteNumber: '10500', deviceNumber: '10501', priority: 'Vysoká' };
  it('prázdný filtr propustí vše; lokalita, soubor a priorita omezují', () => {
    expect(matchesScope(EMPTY_SCOPE, item)).toBe(true);
    expect(matchesScope({ ...EMPTY_SCOPE, site: '10500' }, item)).toBe(true);
    expect(matchesScope({ ...EMPTY_SCOPE, site: '10510' }, item)).toBe(false);
    expect(matchesScope({ ...EMPTY_SCOPE, device: '10501' }, item)).toBe(true);
    expect(matchesScope({ ...EMPTY_SCOPE, device: '10502' }, item)).toBe(false);
    expect(matchesScope({ ...EMPTY_SCOPE, priority: 'Havárie' }, item)).toBe(false);
  });
  it('„celá lokalita“ vybere položky bez souboru nebo se souborem rovným číslu lokality', () => {
    const wide = { ...EMPTY_SCOPE, device: SITE_WIDE_FILTER };
    expect(matchesScope(wide, { siteNumber: '10500', deviceNumber: '10500' })).toBe(true);
    expect(matchesScope(wide, { siteNumber: '10500' })).toBe(true);
    expect(matchesScope(wide, item)).toBe(false);
  });
});
