/** Datový sklad pro CF SELATO v paměti — pro náhled a testy (stejné chování jako SharePoint: nic se nemaže). */

import { CfFeedDiff, CfFeedLine, CfFeedProject } from '../../core/cfFeed';
import { ICfFeedRepository } from '../repositories';

export class MockCfFeedRepository implements ICfFeedRepository {
  public readonly lines = new Map<string, CfFeedLine>();
  public readonly projects = new Map<string, CfFeedProject & { modified?: Date }>();
  public available = true;
  /** Simulace výpadku zápisu (testy). */
  public failWrites = false;

  public async isAvailable(): Promise<boolean> {
    return this.available;
  }

  public async listLines(projectNumber: string): Promise<CfFeedLine[]> {
    return Array.from(this.lines.values())
      .filter((l) => l.projectNumber === projectNumber)
      .map((l) => ({ ...l }));
  }

  public async listProjects(): Promise<(CfFeedProject & { modified?: Date })[]> {
    return Array.from(this.projects.values()).map((p) => ({ ...p }));
  }

  public async write(project: CfFeedProject, diff: CfFeedDiff): Promise<void> {
    if (this.failWrites || !this.available) {
      throw new Error('Sklad CF SELATO není dostupný.');
    }
    diff.add.concat(diff.update).forEach((l) => this.lines.set(l.lineKey, { ...l }));
    diff.deactivate.forEach((key) => {
      const l = this.lines.get(key);
      if (l) {
        this.lines.set(key, { ...l, isActive: false });
      }
    });
    this.projects.set(project.projectNumber, { ...project, modified: new Date() });
  }
}
