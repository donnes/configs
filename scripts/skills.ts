import * as fs from 'node:fs';
import * as path from 'node:path';
import * as p from '@clack/prompts';
import { children, exists, Files, realPath } from './files.ts';
import { answer, canPrompt } from './prompts.ts';
import type { Profile } from './install.ts';

const ROOT = 'agents/skills';
const FLEET = 'fleet';
const OS_GROUPS: readonly string[] = ['macos', 'omarchy'] satisfies readonly Profile[];

const isSkill = (directory: string) => fs.statSync(path.join(directory, 'SKILL.md'), { throwIfNoEntry: false })?.isFile() ?? false;

export class Skills {
  constructor(private files: Files, private claudeHome: string, private profile: Profile) {}

  private root() { return path.join(this.files.repo, ROOT); }

  private fleet() { return path.join(this.root(), FLEET); }

  private groups() {
    return children(this.root()).filter(entry => !path.basename(entry).startsWith('.')
      && fs.statSync(entry, { throwIfNoEntry: false })?.isDirectory() && !isSkill(entry));
  }

  private collections() {
    const elsewhere = [FLEET, ...OS_GROUPS.filter(group => group !== this.profile)];
    return [this.root(), ...this.groups().filter(group => !elsewhere.includes(path.basename(group)))];
  }

  sources() {
    return [...this.collections(), this.fleet()];
  }

  source(name: string) {
    const matches = this.sources().map(root => path.join(root, name)).filter(exists);
    if (matches.length > 1) throw new Error(`ambiguous tracked skill: ${name}`);
    return matches[0] ?? path.join(this.root(), name);
  }

  private agentRoots() {
    return [
      path.join(this.files.home, '.agents/skills'),
      path.join(this.claudeHome, 'skills'),
      path.join(this.files.home, '.gemini/config/skills'),
    ];
  }

  private resolvedLink(file: string, seen = new Set<string>()): string | undefined {
    const existing = realPath(file);
    if (existing) return existing;
    const canonical = path.join(realPath(path.dirname(file)) ?? path.dirname(file), path.basename(file));
    if (seen.has(canonical)) return undefined;
    seen.add(canonical);
    const target = this.files.target(canonical);
    return target ? this.resolvedLink(path.resolve(path.dirname(canonical), target), seen) : canonical;
  }

  private async collection(source: string, uninstall: boolean) {
    const groups = this.groups();
    const entries = children(source).filter(entry => !path.basename(entry).startsWith('.') && !groups.includes(entry)
      && fs.statSync(entry, { throwIfNoEntry: false })?.isDirectory());
    if (!uninstall) for (const entry of entries) this.source(path.basename(entry));
    // Claude links may go through ~/.agents/skills, so process Codex first.
    for (const destination of this.agentRoots()) {
      if (!uninstall) this.files.pruneSkills(destination);
      for (const entry of entries) {
        const target = path.join(destination, path.basename(entry));
        if (!uninstall) await this.files.link(entry, target);
        // Do not traverse a directory link into the repo when removing legacy per-file links.
        else if (this.files.target(target) === entry) this.files.unlink(entry, target);
        else if (fs.statSync(entry, { throwIfNoEntry: false })?.isDirectory() && !this.files.target(target)) this.files.unlinkTree(entry, target);
      }
    }
  }

  // Machines set up while the repo tracked a skills lockfile still link to it.
  private unlinkOldLock() {
    const tracked = path.join(this.files.repo, 'shared/skills.lock.json');
    this.files.unlink(tracked, path.join(this.files.home, '.agents/.skill-lock.json'));
    if (process.env.XDG_STATE_HOME) this.files.unlink(tracked, path.join(process.env.XDG_STATE_HOME, 'skills/.skill-lock.json'));
  }

  async install() {
    for (const source of this.collections()) await this.collection(source, false);
    this.unlinkOldLock();
  }

  async uninstall() {
    for (const source of this.collections()) await this.collection(source, true);
    this.unlinkOldLock();
  }

  async commandCenter(uninstall: boolean) {
    await this.collection(this.fleet(), uninstall);
  }

  async remove(requested: string[]) {
    const { home, dryRun } = this.files;
    let names = [...new Set(requested)];
    const interactive = names.length === 0;
    if (interactive) {
      if (!canPrompt()) throw new Error('interactive removal requires a terminal; pass skill names instead');
      const available = new Set(this.sources().flatMap(children)
        .filter(file => !this.files.target(file) && fs.existsSync(path.join(file, 'SKILL.md'))).map(file => path.basename(file)));
      if (!available.size) { console.log('No tracked skills to remove.'); return; }
      names = answer(await p.multiselect({
        message: 'Select tracked skills to remove',
        options: [...available].sort().map(value => ({ value, label: value })), required: false,
      }));
      if (!names.length) { p.cancel('Removal cancelled.'); return; }
    }
    const directories: string[] = [], links = new Set<string>();
    const agentRoots = this.agentRoots();
    const roots = new Set([
      ...agentRoots,
      ...children(home).filter(file => path.basename(file).startsWith('.') && fs.statSync(file, { throwIfNoEntry: false })?.isDirectory()).map(file => path.join(file, 'skills')),
      ...children(path.join(home, '.config')).filter(file => fs.statSync(file, { throwIfNoEntry: false })?.isDirectory()).map(file => path.join(file, 'skills')),
    ]);
    for (const name of names) {
      if (!/^[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(name)) throw new Error(`invalid skill name: ${name}`);
      const skill = this.source(name);
      if (this.files.target(skill)) throw new Error(`${skill}: refusing to delete a symlinked repo skill`);
      if (exists(skill) && (!fs.statSync(skill).isDirectory() || !fs.statSync(path.join(skill, 'SKILL.md'), { throwIfNoEntry: false })?.isFile())) {
        throw new Error(`${skill}: not a skill directory`);
      }
      if (!exists(skill)) throw new Error(`unknown tracked skill: ${name}`);
      directories.push(skill);
      for (const root of roots) {
        const file = path.join(root, name);
        const target = this.files.target(file);
        const resolved = target ? this.resolvedLink(file) : undefined;
        if (target && resolved === skill) links.add(file);
        else if (fs.existsSync(file) && agentRoots.includes(root)) throw new Error(`${file}: unmanaged copy or link; sync it before removal`);
      }
    }
    // Preflight all names before any deletion.
    for (const file of [...links].sort()) this.files.log('unlink', this.files.pretty(file));
    for (const directory of directories) this.files.log('delete', this.files.pretty(directory));
    if (dryRun) return;
    if (interactive && !answer(await p.confirm({ message: `Delete ${names.join(', ')} from the repository and agents?`, initialValue: false }))) {
      p.cancel('Removal cancelled.');
      return;
    }
    for (const file of links) fs.unlinkSync(file);
    for (const directory of directories) fs.rmSync(directory, { recursive: true });
  }
}
