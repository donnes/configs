import * as fs from 'node:fs';
import * as path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { children, exists, Files, realPath, run, walk, within } from './files.ts';
import { Skills } from './skills.ts';
import { Agents } from './agents.ts';
import { Mise } from './mise.ts';
import { canPrompt } from './prompts.ts';

const EUROPA_THEME = 'donnes/omarchy-europa-theme';

export const components = ['packages', 'gh-extensions', 'apps', 'agents', 'skills', 'mise', 'atuin', 'nvim', 'gradle', 't3code', 'shell', 'tmux', 'git', 'tinycast', 'command-center', 'rea'] as const;
export type Component = typeof components[number];
export type Profile = 'macos' | 'omarchy';

// The Codex home and Claude config directory that agents and skills install into.
export type RuntimeHomes = { codex: string, claude: string };

export function runtimeHomes(home: string): RuntimeHomes {
  return {
    codex: process.env.CODEX_HOME || path.join(home, '.codex'),
    claude: process.env.CLAUDE_CONFIG_DIR || path.join(home, '.claude'),
  };
}

export function listed(file: string) {
  return fs.readFileSync(file, 'utf8').split(/\s+/).filter(Boolean);
}

// Lists the packages pacman has not installed. pacman -T exits 127 when some
// are missing; anything else is a failed query, not an answer.
export function missingPacman(packages: string[]) {
  if (!packages.length) return [];
  const result = spawnSync('pacman', ['-T', ...packages], { encoding: 'utf8' });
  if (result.error || (result.status !== 0 && result.status !== 127)) throw new Error(`pacman -T failed (${result.error?.message ?? result.status})`);
  return result.stdout.split('\n').filter(Boolean);
}

// Lists the formulae or casks Homebrew has not installed. Tap-qualified names
// such as owner/tap/name are installed under their last segment.
export function missingHomebrew(brew: string, kind: '--formula' | '--cask', wanted: string[]) {
  const result = spawnSync(brew, ['list', kind, '-1'], { encoding: 'utf8' });
  if (result.error || result.status !== 0) throw new Error(`${brew} list ${kind} failed`);
  const installed = new Set(result.stdout.split('\n'));
  return wanted.filter(name => !installed.has(path.basename(name)));
}

export function available(profile: Profile) {
  const exclusive: Component[] = profile === 'macos' ? ['apps'] : ['tinycast'];
  return components.filter(component => !exclusive.includes(component));
}

export function detectProfile(): Profile {
  const profile = process.env.DONNES_CONFIGS_PROFILE;
  if (profile === 'macos' || profile === 'omarchy') return profile;
  if (profile) throw new Error('DONNES_CONFIGS_PROFILE must be omarchy or macos');
  if (fs.existsSync('/usr/share/omarchy')) return 'omarchy';
  if (process.platform === 'darwin') return 'macos';
  throw new Error('unsupported system: expected Omarchy or macOS');
}

// gh extensions live in the user's gh data directory, so both profiles share one
// list. Reports owner/repo for each installed extension.
export function ghExtensions() {
  const result = spawnSync('gh', ['extension', 'list'], { encoding: 'utf8' });
  if (result.error || result.status !== 0) throw new Error('gh extension list failed; is gh installed and on PATH?');
  return new Set(result.stdout.split('\n').map(line => line.split('\t')[1]?.trim()).filter(repo => repo !== undefined && repo !== ''));
}

// Omarchy's installers also set up what a bare package install skips, such as
// Steam's 32-bit GPU drivers, the Tailscale service and Zed's theme. Some open
// the app or start a Tailscale login, so each runs only while a package is missing.
// Apps without an installer go through Omarchy's package helpers instead.
type App = { name: string, packages: string[], installer?: [string, ...string[]], aur?: boolean };
export const apps: App[] = [
  { name: 'Steam', packages: ['steam'], installer: ['omarchy-install-gaming-steam'] },
  { name: 'MangoHud', packages: ['mangohud', 'lib32-mangohud'] },
  { name: 'LACT', packages: ['lact'] },
  { name: 'racing wheel tools', packages: ['oversteer', 'new-lg4ff-dkms-git', 'usb_modeswitch'], aur: true },
  { name: 'Tailscale', packages: ['tailscale'], installer: ['omarchy-install-service-tailscale'] },
  { name: 'Zed', packages: ['zed', 'omazed'], installer: ['omarchy-install-editor-zed'] },
  { name: 'Helium', packages: ['helium-browser-bin'], aur: true },
  { name: 'Godot', packages: ['godot'] },
  { name: 'Blender', packages: ['blender'] },
];

// T3 Code's nightly ships as an AppImage on GitHub and updates itself once
// installed. Omarchy's t3code packages would be a second copy on the same data.
export const t3code = {
  appImage: 'Applications/T3-Code.AppImage',
  releases: 'https://api.github.com/repos/pingdotgg/t3code/releases?per_page=30',
  downloads: 'https://github.com/pingdotgg/t3code/releases/download',
  packages: ['t3code-bin', 't3code-nightly-bin'],
};

// HyperFrames' desktop app links only its latest AppImage, without a checksum,
// and records where it lives in ~/.config/HyperFrames/launcher.json when it runs.
// Its own desktop entry only handles its URL schemes and stays out of the app
// launcher, so the step adds a visible one with the icon from the AppImage.
export const hyperframes = {
  appImage: 'Applications/HyperFrames.AppImage',
  download: 'https://hyperframes.dev/studio/download?os=linux',
  entry: '.local/share/applications/hyperframes.desktop',
  icon: '.local/share/icons/dev.hyperframes.desktop.png',
};

// Paper's desktop app is a ToDesktop AppImage that updates itself from this
// feed. Sign-in returns through a paper:// link, so the entry carries Paper's
// desktopName and the user's mimeinfo.cache must list it: GIO and the browser's
// open-with portal only offer handlers from that cache. xdg-open's generic mode
// takes Exec's first word literally, so the path stays unquoted.
export const paper = {
  appImage: 'Applications/Paper.AppImage',
  feed: 'https://download.todesktop.com/2601167vjw8xe',
  entry: '.local/share/applications/paper-desktop.desktop',
  icon: '.local/share/icons/paper-desktop.png',
};

// Godot's Android export (Exporting for Android in the 4.7 docs) and React Native
// builds use this SDK. Godot and Android Studio look in ~/Android/Sdk on Linux.
// Godot's docs advise against distribution SDK packages, which lag behind, so
// the step bootstraps Google's command-line tools and installs with sdkmanager.
// Each package lives in the directory its name spells with / for ;. The
// emulator and its x86_64 image run Android tests on donnes-pc with KVM, which
// needs SVM enabled in the BIOS.
export const androidSdk = {
  root: 'Android/Sdk',
  java: '/usr/lib/jvm/java-17-openjdk',
  repository: 'https://dl.google.com/android/repository',
  packages: [
    'platform-tools', 'build-tools;35.0.1', 'platforms;android-35', 'cmdline-tools;latest', 'cmake;3.10.2.4988404', 'ndk;28.1.13356709',
    'emulator', 'system-images;android-35;google_apis;x86_64',
  ],
};

function download(url: string) {
  const result = spawnSync('curl', ['-fsSL', url], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (result.error || result.status !== 0) throw new Error(`Cannot download ${url}`);
  return result.stdout;
}

export class Installer {
  readonly skills: Skills;
  // For the apply receipt: components that finished every step, those that kept
  // a differing local copy, and the one running when an error stopped the run.
  readonly finished: Component[] = [];
  readonly keptIn = new Set<Component>();
  running?: Component;
  private started = new Set<Component>();

  constructor(readonly files: Files, private profile: Profile, private enabled: Set<Component>,
    readonly homes: RuntimeHomes = runtimeHomes(files.home)) {
    this.skills = new Skills(files, homes.claude, profile);
  }

  private source(relative: string) { return path.join(this.files.repo, relative); }
  private destination(relative: string) { return path.join(this.files.home, relative); }

  // Runs all of a component's steps, once per run, so the receipt marks it
  // finished only after its last step succeeded.
  private async component(name: Component, operation: () => void | Promise<void>) {
    if (!this.enabled.has(name)) { this.files.log('skip', `${name} component disabled`); return; }
    if (this.started.has(name)) throw new Error(`${name} component ran twice; group its steps into one component() call`);
    this.started.add(name);
    const kept = this.files.kept.length;
    this.running = name;
    await operation();
    this.running = undefined;
    if (this.files.kept.length > kept) this.keptIn.add(name);
    this.finished.push(name);
  }

  private async tree(source: string, destination: string, uninstall: boolean) {
    if (uninstall) this.files.unlinkTree(this.source(source), this.destination(destination));
    else await this.files.linkTree(this.source(source), this.destination(destination));
  }

  private async link(source: string, destination: string, uninstall: boolean) {
    if (uninstall) this.files.unlink(this.source(source), this.destination(destination));
    else await this.files.link(this.source(source), this.destination(destination));
  }

  // Omarchy's wallpaper cycling compares resolved paths, so it never advances past a linked wallpaper.
  private copy(from: string, destination: string, uninstall: boolean) {
    const to = this.destination(destination), real = realPath(from);
    if (real !== undefined && realPath(to) === real) {
      this.files.log('keep', `${this.files.pretty(to)} resolves to ${this.files.pretty(from)}; replace it with a directory to install copies`);
      if (!uninstall && !this.files.dryRun) this.files.keep(to);
      return;
    }
    for (const file of walk(from)) {
      const copy = path.join(to, path.relative(from, file)), stock = realPath(file);
      if (stock === undefined) { this.files.log('skip', `${this.files.pretty(file)} points to a missing image`); continue; }
      const stat = fs.lstatSync(copy, { throwIfNoEntry: false });
      const current = stat?.isFile() && fs.readFileSync(copy).equals(fs.readFileSync(file));
      if (uninstall) {
        if (!current) continue;
        this.files.log('remove', this.files.pretty(copy));
        if (!this.files.dryRun) fs.unlinkSync(copy);
      } else if (current) this.files.log('skip', `${this.files.pretty(copy)} is current`);
      else if (stat && !(stat.isSymbolicLink() && realPath(copy) === stock)) {
        this.files.log('keep', `${this.files.pretty(copy)} differs from ${this.files.pretty(file)}; delete it to install the theme's copy`);
        if (!this.files.dryRun) this.files.keep(copy);
      } else {
        this.files.log('copy', `${this.files.pretty(file)} -> ${this.files.pretty(copy)}`);
        if (this.files.dryRun) continue;
        fs.mkdirSync(path.dirname(copy), { recursive: true });
        fs.rmSync(copy, { force: true });
        fs.copyFileSync(file, copy);
      }
    }
  }

  private block(destination: string, content: string, uninstall: boolean) {
    this.files.block(this.destination(destination), uninstall ? undefined : content);
  }

  private rea(uninstall: boolean) {
    // REA's uninstall affects every registered client, not just our two clients.
    if (uninstall) {
      this.files.log('note', 'REA left installed; its upstream uninstall affects all clients');
      return;
    }
    const args = ['--yes', 'rea-agents@6.5.0', 'setup', '--client', 'codex', '--client', 'claude_code'];
    this.files.log('setup', `npx ${[...args, this.files.dryRun ? '--dry-run' : '--yes'].join(' ')}`);
    if (!this.files.dryRun) run('npx', [...args, '--yes']);
  }

  private packages() {
    if (this.profile === 'omarchy') {
      const wanted = listed(this.source('omarchy/packages.txt'));
      const missing = missingPacman(wanted);
      if (!missing.length) this.files.log('skip', `${wanted.length} listed packages already installed`);
      else {
        this.files.log('package', `yay -S --needed ${missing.join(' ')}`);
        // yay prompts for confirmation and sudo, which would hang without a terminal.
        if (!this.files.dryRun && !canPrompt()) throw new Error(`missing packages: ${missing.join(' ')}; install them from a terminal with ./cli --only packages`);
        if (!this.files.dryRun) run('yay', ['-S', '--needed', ...missing]);
      }
    } else this.homebrew();
  }

  private ghExtensions() {
    const installed = ghExtensions();
    for (const repo of listed(this.source('shared/gh-extensions.txt'))) {
      if (installed.has(repo)) { this.files.log('skip', `gh extension ${repo} already installed`); continue; }
      this.files.log('package', `gh extension install ${repo}`);
      if (!this.files.dryRun) run('gh', ['extension', 'install', repo]);
    }
  }

  private homebrew() {
    const { dryRun } = this.files;
    const executable = spawnSync('/bin/sh', ['-c', 'command -v brew'], { encoding: 'utf8' }).stdout?.trim();
    let brew = executable || 'brew';
    if (!executable) {
      this.files.log('package', 'install Homebrew');
      if (!dryRun) {
        const download = spawnSync('curl', ['-fsSL', 'https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh'], { encoding: 'utf8' });
        if (download.error || download.status !== 0) throw new Error('Cannot download the Homebrew installer');
        const result = spawnSync('/bin/bash', ['-c', download.stdout], { stdio: 'inherit', env: { ...process.env, NONINTERACTIVE: '1' } });
        if (result.error || result.status !== 0) throw new Error('Homebrew installation failed');
        brew = ['/opt/homebrew/bin/brew', '/usr/local/bin/brew'].find(file => fs.existsSync(file)) ?? '';
        if (!brew) throw new Error('Homebrew installed but brew was not found');
      }
    }
    for (const [list, kind] of [['packages.txt', '--formula'], ['casks.txt', '--cask']] as const) {
      const wanted = listed(this.source(`macos/${list}`));
      // A fresh Homebrew has nothing installed yet; a preview cannot query it.
      const missing = executable ? missingHomebrew(brew, kind, wanted) : wanted;
      if (!missing.length) { this.files.log('skip', `${wanted.length} listed Homebrew ${kind === '--cask' ? 'casks' : 'formulae'} already installed`); continue; }
      // Homebrew asks for third-party taps to be trusted before installing from them.
      const taps = [...new Set(missing.filter(name => name.split('/').length === 3).map(name => path.dirname(name)))];
      for (const tap of taps) this.files.log('package', `${brew} trust --tap ${tap}`);
      this.files.log('package', `${brew} install ${kind} ${missing.join(' ')}`);
      if (dryRun) continue;
      for (const tap of taps) run(brew, ['trust', '--tap', tap]);
      run(brew, ['install', kind, ...missing]);
    }
  }

  private apps() {
    for (const { name, packages, installer, aur } of apps) {
      const present = spawnSync('omarchy-pkg-present', packages, { stdio: 'ignore' }).status === 0;
      const [command, ...args] = installer ?? [aur ? 'omarchy-pkg-aur-add' : 'omarchy-pkg-add', ...packages];
      this.files.log(present ? 'skip' : 'app', present ? `${name}: already installed` : `${name}: ${[command, ...args].join(' ')}`);
      if (!present && !this.files.dryRun) run(command, args);
    }
    this.t3code();
    this.hyperframes();
    this.paper();
    this.androidSdk();
  }

  private androidSdk() {
    const root = this.destination(androidSdk.root);
    const missing = androidSdk.packages.filter(name => !fs.existsSync(path.join(root, ...name.split(';'))));
    if (!missing.length) { this.files.log('skip', `Android SDK: ${androidSdk.packages.length} packages installed`); return; }
    this.files.log('app', `Android SDK: sdkmanager --install ${missing.join(' ')} -> ${this.files.pretty(root)}`);
    if (this.files.dryRun) return;
    fs.mkdirSync(root, { recursive: true });
    const bootstrap = fs.mkdtempSync(path.join(root, '.cmdline-tools-'));
    try {
      let sdkmanager = path.join(root, 'cmdline-tools/latest/bin/sdkmanager');
      if (!fs.existsSync(sdkmanager)) {
        // The repository manifest names the current command-line tools zip and its SHA-1.
        const manifest = download(`${androidSdk.repository}/repository2-3.xml`);
        const entry = manifest.split('<remotePackage path="cmdline-tools;latest">')[1]?.split('</remotePackage>')[0] ?? '';
        const [, sha1, file] = entry.match(/<checksum type="sha1">([0-9a-f]{40})<\/checksum>\s*<url>(commandlinetools-linux-[^<]+)<\/url>/) ?? [];
        if (!sha1 || !file) throw new Error('Android SDK: cannot find the Linux command-line tools in the repository manifest');
        const zip = path.join(bootstrap, file);
        run('curl', ['-fsSL', '-o', zip, `${androidSdk.repository}/${file}`]);
        if (createHash('sha1').update(fs.readFileSync(zip)).digest('hex') !== sha1) throw new Error(`${file} does not match its published checksum`);
        run('unzip', ['-q', zip, '-d', bootstrap]);
        sdkmanager = path.join(bootstrap, 'cmdline-tools/bin/sdkmanager');
      }
      // sdkmanager asks to accept each package's license; installing the SDK accepts them.
      const result = spawnSync(sdkmanager, [`--sdk_root=${root}`, '--install', ...missing], {
        stdio: ['pipe', 'inherit', 'inherit'], input: 'y\n'.repeat(20), env: { ...process.env, JAVA_HOME: androidSdk.java },
      });
      if (result.error) throw result.error;
      if (result.status !== 0) throw new Error(`Android SDK: sdkmanager failed (${result.signal ?? result.status}); it needs JDK 17 (jdk17-openjdk from ./cli --only packages)`);
    } finally {
      fs.rmSync(bootstrap, { recursive: true, force: true });
    }
  }

  private t3code() {
    const appImage = this.destination(t3code.appImage);
    if (fs.existsSync(appImage)) { this.files.log('skip', 'T3 Code: already installed'); return; }
    const missing = missingPacman(t3code.packages);
    const packaged = t3code.packages.filter(name => !missing.includes(name));
    if (packaged.length) throw new Error(`T3 Code: remove ${packaged.join(' ')} first (sudo pacman -R ${packaged.join(' ')}); the AppImage replaces it`);
    this.files.log('app', `T3 Code: latest nightly AppImage -> ${this.files.pretty(appImage)}`);
    if (this.files.dryRun) return;
    const releases: { tag_name: string }[] = JSON.parse(download(t3code.releases));
    const tag = releases.find(release => release.tag_name.includes('-nightly.'))?.tag_name;
    if (!tag) throw new Error('T3 Code: no nightly release found');
    this.updaterAppImage('T3 Code', appImage, `${t3code.downloads}/${tag}`, 'nightly-linux.yml');
  }

  // electron-updater's manifest names the x86_64 AppImage and its checksum.
  private updaterAppImage(name: string, appImage: string, base: string, manifestFile: string) {
    const manifest = download(`${base}/${manifestFile}`);
    const file = manifest.match(/^path: (\S+)$/m)?.[1], sha512 = manifest.match(/^sha512: (\S+)$/m)?.[1];
    if (!file || !sha512) throw new Error(`${name}: cannot read ${base}/${manifestFile}`);
    this.appImage(appImage, `${base}/${file}`, sha512);
  }

  private hyperframes() {
    const appImage = this.destination(hyperframes.appImage);
    if (fs.existsSync(appImage)) this.files.log('skip', 'HyperFrames: already installed');
    else {
      this.files.log('app', `HyperFrames: latest AppImage -> ${this.files.pretty(appImage)}`);
      if (!this.files.dryRun) this.appImage(appImage, hyperframes.download);
    }
    const entry = this.destination(hyperframes.entry), icon = this.destination(hyperframes.icon);
    if (fs.existsSync(entry)) { this.files.log('skip', `HyperFrames: ${this.files.pretty(entry)} exists`); return; }
    this.files.log('app', `HyperFrames: launcher entry -> ${this.files.pretty(entry)}`);
    if (this.files.dryRun) return;
    this.extract('HyperFrames', appImage, path.basename(icon), icon);
    fs.mkdirSync(path.dirname(entry), { recursive: true });
    fs.writeFileSync(entry, [
      '[Desktop Entry]', 'Type=Application', 'Name=HyperFrames', 'Comment=Write HTML, render video',
      `Exec="${appImage}" %U`, `Icon=${icon}`, 'Terminal=false', 'Categories=AudioVideo;Video;', 'StartupWMClass=hyperframes', '',
    ].join('\n'));
  }

  private paper() {
    const appImage = this.destination(paper.appImage);
    if (fs.existsSync(appImage)) this.files.log('skip', 'Paper: already installed');
    else {
      this.files.log('app', `Paper: latest AppImage -> ${this.files.pretty(appImage)}`);
      if (!this.files.dryRun) this.updaterAppImage('Paper', appImage, paper.feed, 'latest-linux.yml');
    }
    const entry = this.destination(paper.entry), icon = this.destination(paper.icon);
    if (fs.existsSync(entry)) { this.files.log('skip', `Paper: ${this.files.pretty(entry)} exists`); return; }
    this.files.log('app', `Paper: launcher entry -> ${this.files.pretty(entry)}`);
    if (this.files.dryRun) return;
    this.extract('Paper', appImage, 'usr/share/icons/hicolor/256x256/apps/paper-desktop.png', icon);
    fs.mkdirSync(path.dirname(entry), { recursive: true });
    fs.writeFileSync(entry, [
      '[Desktop Entry]', 'Type=Application', 'Name=Paper', `Exec=${appImage} %U`, `Icon=${icon}`, 'Terminal=false',
      'Categories=Graphics;', 'StartupWMClass=Paper', 'MimeType=x-scheme-handler/paper;', '',
    ].join('\n'));
    run('update-desktop-database', [path.dirname(entry)]);
  }

  // An AppImage extracts the files matching its argument into ./squashfs-root.
  private extract(name: string, appImage: string, file: string, destination: string) {
    const extracted = fs.mkdtempSync(path.join(this.files.home, '.appimage-extract-'));
    try {
      spawnSync(appImage, ['--appimage-extract', file], { cwd: extracted, stdio: 'ignore' });
      const source = path.join(extracted, 'squashfs-root', file);
      if (!fs.existsSync(source)) throw new Error(`${name}: ${file} is missing from the AppImage`);
      fs.mkdirSync(path.dirname(destination), { recursive: true });
      fs.copyFileSync(source, destination);
    } finally {
      fs.rmSync(extracted, { recursive: true, force: true });
    }
  }

  // Downloads next to the destination, so a failed or tampered download never
  // leaves an AppImage that later runs would take as installed.
  private appImage(appImage: string, url: string, sha512?: string) {
    const partial = `${appImage}.part`;
    fs.mkdirSync(path.dirname(appImage), { recursive: true });
    run('curl', ['-fsSL', '-o', partial, url]);
    if (sha512 && createHash('sha512').update(fs.readFileSync(partial)).digest('base64') !== sha512) {
      fs.rmSync(partial);
      throw new Error(`${path.basename(url)} does not match its published checksum`);
    }
    fs.chmodSync(partial, 0o755);
    fs.renameSync(partial, appImage);
  }

  private async nvim(uninstall: boolean) {
    const destination = this.destination('.config/nvim'), source = this.source('shared/nvim');
    if (uninstall) {
      this.files.unlinkTree(source, destination);
      this.files.unlinkTree(this.source(`${this.profile}/nvim`), destination);
      return;
    }
    let assumeMissing = !exists(destination);
    if (this.files.target(path.join(destination, 'init.lua')) !== path.join(source, 'init.lua') && this.files.target(destination)) {
      this.files.log(this.files.legacy(destination) ? 'relink' : 'unlink', `${this.files.pretty(destination)} -> per-file links`);
      if (!this.files.dryRun) fs.unlinkSync(destination);
      assumeMissing = true;
    }
    await this.files.linkTree(source, destination, assumeMissing, this.profile === 'omarchy' ? 'lua/plugins/theme.lua' : '');
    await this.files.linkTree(this.source(`${this.profile}/nvim`), destination, this.profile === 'omarchy' && assumeMissing);
    if (this.profile === 'omarchy') {
      await this.files.link(this.destination('.local/state/omarchy/current/theme/neovim.lua'), path.join(destination, 'lua/plugins/theme.lua'), assumeMissing);
    }
  }

  private async t3codeConfig(uninstall: boolean) {
    // T3 Code refuses a symlinked theme file but follows a symlinked themes
    // directory, so the directory is the link. Themes published on either
    // machine land in the repo.
    await this.link('shared/t3code/themes', '.t3/userdata/themes', uninstall);
    // T3 Code symlinks <profile>/config/skills -> ~/.gemini/config/skills; agy's
    // --gemini-dir protection boundary rejects nested symlinks accessed through
    // that path, while an absolute path in ~/.gemini/config/skills.json works.
    const userSkills = this.destination('.gemini/config/skills');
    const userSkillsJson = this.destination('.gemini/config/skills.json');
    const desiredSkillsJson = `${JSON.stringify({ entries: [{ path: userSkills }] }, null, 2)}\n`;
    const userJsonTarget = this.files.target(userSkillsJson);
    const userJsonContent = !userJsonTarget && fs.statSync(userSkillsJson, { throwIfNoEntry: false })?.isFile()
      ? fs.readFileSync(userSkillsJson, 'utf8') : undefined;
    if (uninstall) {
      if (userJsonContent === desiredSkillsJson || (userJsonTarget && this.files.managed(userSkillsJson))) {
        this.files.log('remove', this.files.pretty(userSkillsJson));
        if (!this.files.dryRun) fs.unlinkSync(userSkillsJson);
      }
    } else if (userJsonContent === desiredSkillsJson) {
      this.files.log('skip', `${this.files.pretty(userSkillsJson)} is current`);
    } else if (userJsonContent !== undefined || (userJsonTarget && !this.files.managed(userSkillsJson))) {
      this.files.log('keep', `${this.files.pretty(userSkillsJson)} differs from generated config`);
      if (!this.files.dryRun) this.files.keep(userSkillsJson);
    } else {
      this.files.log(exists(userSkillsJson) ? 'replace' : 'write', this.files.pretty(userSkillsJson));
      if (!this.files.dryRun) {
        fs.mkdirSync(path.dirname(userSkillsJson), { recursive: true });
        if (userJsonTarget) fs.unlinkSync(userSkillsJson);
        const temporary = `${userSkillsJson}.donnes-configs.${process.pid}`;
        fs.writeFileSync(temporary, desiredSkillsJson);
        fs.renameSync(temporary, userSkillsJson);
      }
    }
    const previewContent = this.files.dryRun ? desiredSkillsJson : undefined;
    for (const profile of children(this.destination('.t3/userdata/providers/antigravity'))) {
      if (this.files.target(profile) || !fs.statSync(profile, { throwIfNoEntry: false })?.isDirectory()) continue;
      const skills = path.join(profile, 'config/skills');
      const marker = path.join(skills, '.keep');
      const skillsJson = path.join(profile, 'config/skills.json');
      if (uninstall) {
        this.files.unlink(userSkillsJson, skillsJson);
        if (!this.files.target(skills) && fs.statSync(skills, { throwIfNoEntry: false })?.isDirectory()) {
          const entries = fs.readdirSync(skills);
          if (entries.length === 1 && entries[0] === '.keep' && fs.lstatSync(marker).isFile()) {
            this.files.log('remove', this.files.pretty(skills));
            if (!this.files.dryRun) { fs.unlinkSync(marker); fs.rmdirSync(skills); }
          }
        }
        continue;
      }
      const target = this.files.target(skills);
      const resolvedTarget = target ? path.resolve(path.dirname(skills), target) : undefined;
      if (!target && fs.statSync(skills, { throwIfNoEntry: false })?.isDirectory() && fs.readdirSync(skills).length > 0) {
        this.files.log('skip', `${this.files.pretty(skills)} is a non-empty directory`);
      } else if (!target && exists(skills) && !fs.statSync(skills, { throwIfNoEntry: false })?.isDirectory()) {
        this.files.log('keep', `${this.files.pretty(skills)} is not a directory`);
        if (!this.files.dryRun) this.files.keep(skills);
      } else if (target && resolvedTarget !== userSkills) {
        this.files.log('keep', `${this.files.pretty(skills)} links to ${target}`);
        if (!this.files.dryRun) this.files.keep(skills);
      } else {
        // A non-empty folder stops T3 Code's rmdir+symlink on launch.
        this.files.log(target ? 'replace' : 'create', `${this.files.pretty(skills)} placeholder (use skills.json)`);
        if (!this.files.dryRun) {
          if (target) fs.unlinkSync(skills);
          fs.mkdirSync(skills, { recursive: true });
          fs.writeFileSync(marker, '');
        }
      }
      await this.files.link(userSkillsJson, skillsJson, false, previewContent);
    }
  }

  private async shared(uninstall: boolean) {
    await this.component('agents', () => new Agents(this.files, this.profile, this.homes).apply(uninstall));
    await this.component('skills', () => uninstall ? this.skills.uninstall() : this.skills.install());
    await this.component('command-center', () => this.skills.commandCenter(uninstall));
    await this.component('mise', () => new Mise(this.files, this.profile).apply(uninstall));
    await this.component('atuin', () => this.tree('shared/atuin', '.config/atuin', uninstall));
    await this.component('nvim', () => this.nvim(uninstall));
    // Each machine builds Android for its own emulator ABI; Gradle writes nothing else to this file.
    await this.component('gradle', () => this.link(`${this.profile}/gradle.properties`, '.gradle/gradle.properties', uninstall));
    await this.component('t3code', () => this.t3codeConfig(uninstall));
    if (!uninstall) for (const name of ['ghostty', 'yazi', 'ssh']) this.files.log('skip', `shared/${name} is excluded from the default install`);
  }

  private async platform(uninstall: boolean) {
    const macos = this.profile === 'macos';
    await this.component('shell', async () => {
      if (macos) {
        await this.link('macos/zshrc', '.zshrc', uninstall);
        this.block('.zshenv', `source "${this.source('macos/zshenv')}"`, uninstall);
        // macOS login shells reorder PATH after .zshenv, so mise's shims go in .zprofile.
        this.block('.zprofile', `source "${this.source('macos/zprofile')}"`, uninstall);
        await this.tree('macos/bin', '.local/bin', uninstall);
      } else {
        this.block('.bashrc', `source "${this.source('omarchy/bashrc.local')}"`, uninstall);
        await this.tree('omarchy/uwsm', '.config/uwsm', uninstall);
        await this.link('omarchy/helium-browser-flags.conf', '.config/helium-browser-flags.conf', uninstall);
        await this.tree('omarchy/bin', '.local/bin', uninstall);
        await this.tree('omarchy/hypr', '.config/hypr', uninstall);
        // Omarchy ignores Lua in a theme it cloned itself, but trusts a link to
        // the user's own checkout, so Europa is cloned beside this repo and linked.
        const europa = this.destination('.donnes/omarchy-europa-theme');
        if (!uninstall && !exists(europa)) {
          this.files.log('clone', `${EUROPA_THEME} -> ${this.files.pretty(europa)}`);
          if (!this.files.dryRun) run('gh', ['repo', 'clone', EUROPA_THEME, europa]);
        }
        const variants = children(path.join(europa, 'variants')).map(source => ({ name: `europa-${path.basename(source)}`, source }));
        for (const { name, source } of [{ name: 'europa', source: europa }, ...variants]) {
          const theme = this.destination(`.config/omarchy/themes/${name}`);
          if (uninstall) this.files.unlink(source, theme);
          else await this.files.link(source, theme);
        }
        for (const { name } of variants) this.copy(path.join(europa, 'backgrounds'), `.config/omarchy/backgrounds/${name}`, uninstall);
      }
    });
    await this.component('git', async () => {
      // Git reads ~/.config/git/ignore as the global ignore while core.excludesFile is unset.
      await this.link('shared/git/ignore', '.config/git/ignore', uninstall);
      if (!macos) return;
      // ~/.gitconfig stays local because it holds the identity and account routing;
      // it includes the shared settings. Older installs linked the file itself, and
      // a block written through that link would make the repo file include itself.
      const config = this.destination('.gitconfig'), source = this.source('macos/gitconfig');
      this.files.unlink(source, config);
      if (this.files.target(config) !== source) this.files.block(config, uninstall ? undefined : `[include]\n\tpath = ${source}`);
    });
    // Tinycast's imported script commands run these files from ~/Scripts/Tinycast.
    if (macos) await this.component('tinycast', () => this.tree('macos/tinycast', 'Scripts/Tinycast', uninstall));
    await this.component('tmux', async () => {
      if (macos) { await this.link('macos/tmux.conf', '.tmux.conf', uninstall); return; }
      const config = this.destination('.config/tmux/tmux.conf');
      if (!uninstall && !this.files.dryRun && !fs.existsSync(config)) throw new Error(`${config} is missing; restore Omarchy's tmux config first`);
      await this.link('omarchy/tmux.local.conf', '.config/tmux/local.conf', uninstall);
      this.files.block(config, uninstall ? undefined : 'source-file -q ~/.config/tmux/local.conf');
    });
  }

  async apply(uninstall: boolean) {
    await this.component('rea', () => this.rea(uninstall));
    if (!uninstall) {
      await this.component('packages', () => this.packages());
      await this.component('gh-extensions', () => this.ghExtensions());
      if (this.profile === 'omarchy') await this.component('apps', () => this.apps());
      await this.shared(false);
      await this.platform(false);
    } else {
      await this.platform(true);
      await this.shared(true);
      this.files.log('note', 'packages, gh extensions and apps were left untouched');
    }
  }

  async importPath(input: string, update: boolean) {
    const expanded = input.startsWith('~/') ? this.destination(input.slice(2)) : path.resolve(input);
    const source = path.join(fs.realpathSync(path.dirname(expanded)), path.basename(expanded));
    if (!exists(source)) throw new Error(`${source} does not exist`);
    if (this.files.target(source)) throw new Error(`${source} is already a symlink${update ? '; edits already write through to its target' : ''}`);
    const mapping = [
      ['.agents/skills', 'agents/skills'], ['.config/nvim', 'shared/nvim'], ['.config/atuin', 'shared/atuin'],
      [this.profile === 'macos' ? 'Library/Application Support/com.mitchellh.ghostty' : '.config/ghostty', 'shared/ghostty'],
      ['.config/yazi', 'shared/yazi'], ['.ssh', 'shared/ssh'], ['.local/bin', `${this.profile}/bin`],
      ...(this.profile === 'omarchy' ? [['.config/hypr', 'omarchy/hypr']] : []),
    ].find(([destination]) => destination !== undefined && within(source, this.destination(destination)));
    const [localRoot, repoRoot] = mapping ?? [];
    if (!localRoot || !repoRoot) throw new Error(`${source} is outside the managed path map`);
    if (source === this.destination(localRoot)) throw new Error(`${update ? 'update' : 'adopt'} a file or child directory, not the managed root itself`);
    const relative = path.relative(this.destination(localRoot), source);
    const [skillName, ...skillPath] = relative.split(path.sep);
    const target = repoRoot === 'agents/skills' && skillName
      ? path.join(this.skills.source(skillName), ...skillPath)
      : update && source === this.destination('.config/nvim/lazy-lock.json')
      ? this.source(`${this.profile}/nvim/lazy-lock.json`)
      : this.source(path.join(repoRoot, relative));
    const directory = fs.statSync(source).isDirectory();
    const skill = directory && this.skills.sources().includes(path.dirname(target));
    if (!update) {
      if (exists(target)) throw new Error(`${this.files.pretty(target)} already exists`);
      this.files.log('adopt', `${this.files.pretty(source)} -> ${this.files.pretty(target)}`);
      if (!this.files.dryRun) {
        fs.mkdirSync(path.dirname(target), { recursive: true });
        // Copy before removing, supporting adoption across filesystem boundaries.
        fs.cpSync(source, target, { recursive: true, preserveTimestamps: true, verbatimSymlinks: true });
        fs.rmSync(source, { recursive: true });
      }
    } else {
      if (!exists(target)) throw new Error(`${this.files.pretty(target)} does not exist; use adopt instead`);
      if (fs.statSync(target).isDirectory() !== directory) throw new Error(`${this.files.pretty(target)} has a different file type`);
      for (const file of directory ? walk(source).filter(file => fs.lstatSync(file).isFile()) : [source]) {
        const destination = directory ? path.join(target, path.relative(source, file)) : target;
        const identical = fs.existsSync(destination) && fs.statSync(destination).isFile() && fs.readFileSync(file).equals(fs.readFileSync(destination));
        if (!identical) this.files.log('update', `${this.files.pretty(file)} -> ${this.files.pretty(destination)}`);
        if (!this.files.dryRun) {
          const parent = realPath(path.dirname(destination));
          if (parent && within(parent, source)) throw new Error(`${destination}: points back into the local copy`);
          fs.mkdirSync(path.dirname(destination), { recursive: true });
          const mode = fs.statSync(destination, { throwIfNoEntry: false })?.mode;
          // Replacing a detached file must not write through a repo link into another file.
          if (this.files.target(destination)) fs.unlinkSync(destination);
          fs.copyFileSync(file, destination);
          if (mode !== undefined) fs.chmodSync(destination, mode & 0o777);
        }
      }
    }
    if (directory && !skill) {
      if (this.files.dryRun) for (const file of walk(source)) this.files.log('link', `${this.files.pretty(file)} -> ${this.files.pretty(path.join(target, path.relative(source, file)))}`);
      else await this.files.linkTree(target, source, !update);
    } else if (this.files.dryRun) this.files.log('link', `${this.files.pretty(source)} -> ${this.files.pretty(target)}`);
    else await this.files.link(target, source, !update);
  }
}
