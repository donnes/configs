"""Test double for the external commands the CLI runs: package managers, service
managers, downloads and REA's npx. The harness installs one wrapper per command
name that runs `boundary.py STATE NAME ARGS...`.

Each double keeps the machine state the real tool would keep (installed
packages, loaded agents, enabled timers) in the JSON STATE file, and rejects the
calls the real tool would reject or that would change more than asked, such as
reinstalling an installed package, which upgrades it. Any invocation it does not
model fails with status 97 and is recorded under "unexpected", which the
harness reports, so a new command can never pass silently.
"""
import base64
import hashlib
import io
import json
import os
import plistlib
import sys
import zipfile
from pathlib import Path

state_file, name, args = Path(sys.argv[1]), sys.argv[2], sys.argv[3:]
state = json.loads(state_file.read_text())
home = Path(os.environ['HOME'])


def save():
    state_file.write_text(json.dumps(state, indent=2))


def done(code=0, out='', err=''):
    save()
    if out:
        print(out)
    if err:
        print(err, file=sys.stderr)
    sys.exit(code)


def unexpected():
    state['unexpected'].append([name, *args])
    done(97, err=f'boundary double: unexpected call: {name} {" ".join(args)}')


# Omarchy's installers and the packages they install.
INSTALLERS = {
    'omarchy-install-gaming-steam': ['steam'],
    'omarchy-install-service-tailscale': ['tailscale'],
    'omarchy-install-editor-zed': ['zed', 'omazed'],
}

def brew():
    store = state['brew']
    if args == ['--prefix']:
        done(out='/opt/homebrew')
    if len(args) == 3 and args[0] == 'list' and args[1] in ('--formula', '--cask') and args[2] == '-1':
        done(out='\n'.join(store['casks' if args[1] == '--cask' else 'formulae']))
    # Each cask's artifacts carry the paths it installed as targets, from store['targets'].
    if args[:3] == ['info', '--cask', '--json=v2'] and args[3:]:
        unknown = [token for token in args[3:] if token not in store['casks']]
        if unknown:
            done(1, err=f'Error: Cask \'{unknown[0]}\' is unavailable: No Cask with this name exists.')
        done(out=json.dumps({'formulae': [], 'casks': [
            {'token': token, 'artifacts': [{'app': [Path(target).name], 'target': target}
                                           for target in store['targets'].get(token, [])]}
            for token in args[3:]]}))
    if args[:2] == ['trust', '--tap'] and len(args) == 3:
        store['taps'].append(args[2])
        done()
    if args[:1] == ['install'] and args[1:2] in (['--formula'], ['--cask']) and args[2:]:
        kind = 'casks' if args[1] == '--cask' else 'formulae'
        for package in args[2:]:
            tap = package.rsplit('/', 1)[0] if package.count('/') == 2 else None
            if tap and tap not in store['taps']:
                done(1, err=f'Error: {tap} is not trusted; run brew trust --tap {tap}')
            if package.split('/')[-1] in store[kind]:
                done(1, err=f'Error: {package} is already installed; installing it again upgrades it')
        store[kind] += [package.split('/')[-1] for package in args[2:]]
        done()
    unexpected()


T3_RELEASES = 'https://api.github.com/repos/pingdotgg/t3code/releases?per_page=30'
T3_DOWNLOADS = 'https://github.com/pingdotgg/t3code/releases/download/'
HYPERFRAMES_DOWNLOAD = 'https://hyperframes.dev/studio/download?os=linux'
APPIMAGE = '''#!/bin/sh
[ "$#" = 2 ] && [ "$1" = --appimage-extract ] || exit 1
mkdir -p "squashfs-root/$(dirname "$2")" && printf icon > "squashfs-root/$2"
'''
PAPER_FEED = 'https://download.todesktop.com/2601167vjw8xe/'
PAPER_FILE = 'paper-desktop-0.5.19-build-261113wtgdq1unn-x86_64.AppImage'


def paper_manifest():
    # The feed lists every Linux package; the top-level path and sha512 name the AppImage.
    digest = base64.b64encode(hashlib.sha512(APPIMAGE.encode()).digest()).decode()
    return (f'version: 0.5.19\nfiles:\n  - url: {PAPER_FILE}\n    sha512: {digest}\n'
            f'  - url: paper-desktop-0.5.19-build-261113wtgdq1unn-amd64.deb\n    sha512: deb\n'
            f'path: {PAPER_FILE}\nsha512: {digest}\n')


ANDROID_REPOSITORY = 'https://dl.google.com/android/repository/'
ANDROID_TOOLS = 'commandlinetools-linux-16111833_latest.zip'
ANDROID_JAVA = '/usr/lib/jvm/java-17-openjdk'


def sdkmanager_script():
    return f'#!/bin/sh\nexec "{sys.executable}" -I "{Path(__file__).resolve()}" "{state_file.resolve()}" sdkmanager "$@"\n'


def android_tools_zip():
    # The release zip holds cmdline-tools/bin/sdkmanager; here it runs this double.
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, 'w') as archive:
        info = zipfile.ZipInfo('cmdline-tools/bin/sdkmanager', date_time=(2026, 1, 1, 0, 0, 0))
        info.external_attr = 0o100755 << 16
        archive.writestr(info, sdkmanager_script())
    return buffer.getvalue()


def android_manifest():
    # Google's manifest lists older command-line tools too; only "latest" names the current zip.
    checksum = state['android']['checksum'] or hashlib.sha1(android_tools_zip()).hexdigest()
    package = '<remotePackage path="cmdline-tools;{path}"><archives><archive><complete><checksum type="sha1">{sha1}</checksum><url>{url}</url></complete><host-os>linux</host-os></archive></archives></remotePackage>'
    return '\n'.join([package.format(path='9.0', sha1='0' * 40, url='commandlinetools-linux-9123335_latest.zip'),
                      package.format(path='latest', sha1=checksum, url=ANDROID_TOOLS)])


def sdkmanager():
    # Installs each package into the directory its name spells, after its license is accepted.
    if os.environ.get('JAVA_HOME') != ANDROID_JAVA:
        done(1, err='ERROR: sdkmanager needs JDK 17 in JAVA_HOME')
    if len(args) < 3 or not args[0].startswith('--sdk_root=') or args[1] != '--install':
        unexpected()
    if 'y' not in sys.stdin.read():
        done(1, err='Skipping following packages as the license is not accepted')
    root = Path(args[0].split('=', 1)[1])
    for package in args[2:]:
        directory = root.joinpath(*package.split(';'))
        directory.mkdir(parents=True, exist_ok=True)
        if package == 'cmdline-tools;latest':
            (directory / 'bin').mkdir(exist_ok=True)
            (directory / 'bin/sdkmanager').write_text(sdkmanager_script())
            (directory / 'bin/sdkmanager').chmod(0o755)
    state['android']['installs'].append(args[2:])
    done()


def t3_appimage(tag):
    return f'T3-Code-{tag[1:]}-x86_64.AppImage'


FILES_CDN = 'https://files.donnes.dev/'


def cf():
    if (len(args) == 10 and args[:3] == ['r2', 'objects', 'put']
            and args[4] == '--bucket-name' and args[6] == '--file' and args[8] == '--content-type'):
        key, bucket, source, content_type = args[3], args[5], Path(args[7]), args[9]
        if not source.is_file():
            done(1, err=f'Error: file not found: {source}')
        state['r2']['objects'][f'{bucket}/{key}'] = {'contentType': content_type, 'size': source.stat().st_size}
        done(out=json.dumps({'key': key, 'bucket': bucket, 'size': source.stat().st_size}))
    unexpected()


def curl():
    if args[-1:] and args[-1].startswith(FILES_CDN):
        key = args[-1][len(FILES_CDN):]
        exists = f'donnes-files/{key}' in state['r2']['objects']
        if args[:-1] == ['-fsS', '--head', '--retry', '2', '--retry-delay', '1']:
            if state['r2']['failHead']:
                done(22, err='curl: (22) The requested URL returned error: 405')
            if exists:
                done()
            done(22, err='curl: (22) The requested URL returned error: 404')
        if args[:-1] == ['-fsS', '-r', '0-0', '-o', '/dev/null', '--retry', '2', '--retry-delay', '1']:
            if exists:
                done()
            done(22, err='curl: (22) The requested URL returned error: 404')
    if args == ['-fsSL', ANDROID_REPOSITORY + 'repository2-3.xml']:
        done(out=android_manifest())
    if len(args) == 4 and args[:2] == ['-fsSL', '-o'] and args[3] == ANDROID_REPOSITORY + ANDROID_TOOLS:
        state['android']['downloads'] += 1
        Path(args[2]).write_bytes(android_tools_zip())
        done()
    # HyperFrames redirects to its latest AppImage; -L follows the redirect.
    # The AppImage double only extracts a file into ./squashfs-root, as the runtime does.
    if len(args) == 4 and args[:2] == ['-fsSL', '-o'] and args[3] == HYPERFRAMES_DOWNLOAD:
        state['hyperframes']['downloads'] += 1
        Path(args[2]).write_text(APPIMAGE)
        done()
    if args == ['-fsSL', PAPER_FEED + 'latest-linux.yml']:
        done(out=paper_manifest())
    if len(args) == 4 and args[:2] == ['-fsSL', '-o'] and args[3] == PAPER_FEED + PAPER_FILE:
        state['paper']['downloads'] += 1
        Path(args[2]).write_text(APPIMAGE)
        done()
    # GitHub's releases API (newest first) and each tag's assets, which hold
    # the tag's own AppImage bytes; "manifests" overrides a published manifest.
    store = state['t3code']
    if args == ['-fsSL', T3_RELEASES]:
        done(out=json.dumps([{'tag_name': tag} for tag in store['tags']]))
    if args[:1] == ['-fsSL'] and args[-1].startswith(T3_DOWNLOADS):
        tag, file = args[-1][len(T3_DOWNLOADS):].split('/')
        if tag not in store['tags']:
            done(22, err='curl: (22) The requested URL returned error: 404')
        if args[1:] == [args[-1]] and file == 'nightly-linux.yml':
            digest = base64.b64encode(hashlib.sha512(tag.encode()).digest()).decode()
            done(out=store['manifests'].get(tag, f'path: {t3_appimage(tag)}\nsha512: {digest}\n'))
        if len(args) == 4 and args[1] == '-o' and file == t3_appimage(tag):
            store['downloads'].append(file)
            Path(args[2]).write_text(tag)
            done()
    unexpected()


def gh():
    extensions = state['gh']['extensions']
    if args == ['extension', 'list']:
        done(out='\n'.join(f'gh {repo.split("/")[1]}\t{repo}\tv1.0.0' for repo in extensions))
    if args[:2] == ['extension', 'install'] and len(args) == 3:
        if args[2] in extensions:
            done(1, err=f'there is already an installed extension that provides the "{args[2]}" command')
        extensions.append(args[2])
        done()
    # The repos state maps a repository to the files it holds.
    if args[:2] == ['repo', 'clone'] and len(args) == 4 and args[2] in state['gh']['repos']:
        checkout = Path(args[3])
        if os.path.lexists(checkout):
            done(1, err=f'fatal: destination path {checkout} already exists and is not an empty directory.')
        for relative, content in state['gh']['repos'][args[2]].items():
            (checkout / relative).parent.mkdir(parents=True, exist_ok=True)
            (checkout / relative).write_text(content)
        done()
    unexpected()


def packages():
    store = state['pacman']
    installed = store['installed']
    if name == 'pacman' and args[:1] == ['-T']:
        if store['broken']:
            done(1, err='error: failed to initialize alpm library')
        missing = [package for package in args[1:] if package not in installed]
        done(127 if missing else 0, out='\n'.join(missing))
    if name == 'omarchy-pkg-present' and args:
        done(0 if set(args) <= set(installed) else 1)
    if name == 'omarchy-pkg-add' and args:
        aur = [package for package in args if package in store['aur']]
        if aur:
            done(1, err=f'error: target not found: {" ".join(aur)}')
        installed += [package for package in args if package not in installed]
        done()
    if name == 'omarchy-pkg-aur-add' and args:
        installed += [package for package in args if package not in installed]
        done()
    if name == 'yay' and args[:2] == ['-S', '--needed'] and args[2:]:
        if not sys.stdin.isatty():
            done(1, err='yay: confirmation needs a terminal')
        installed += [package for package in args[2:] if package not in installed]
        done()
    installer = INSTALLERS.get(' '.join([name, *args]))
    if installer is not None:
        # The installers reopen apps and restart logins even when nothing is missing.
        if set(installer) <= set(installed):
            done(1, err=f'{name}: already installed; rerunning would reopen it')
        installed += [package for package in installer if package not in installed]
        done()
    unexpected()


def systemctl():
    store = state['systemd']
    units = home / '.config/systemd/user'
    if args[:1] != ['--user']:
        unexpected()
    command = args[1:]
    if command == ['daemon-reload']:
        store['loaded'] = sorted(path.name for path in units.glob('*') if path.exists())
        done()
    if command[:2] in (['enable', '--now'], ['disable', '--now']) and len(command) == 3:
        unit = command[2]
        if command[0] == 'enable':
            if not (units / unit).exists():
                done(1, err=f'Failed to enable unit: Unit file {unit} does not exist.')
            store['loaded'] = sorted({*store['loaded'], unit})
            store['active'] = sorted({*store['active'], unit})
        else:
            store['active'] = [active for active in store['active'] if active != unit]
        done()
    if command[:2] == ['is-active', '--quiet'] and len(command) == 3:
        done(0 if command[2] in store['active'] else 3)
    if command[:1] == ['show'] and len(command) > 1:
        result = store['results'].get(command[1])
        done(0, out='\n'.join(f'{key}={value}' for key, value in (result or {}).items()))
    unexpected()


def launchctl():
    store = state['launchd']
    domain = f'gui/{os.getuid()}'
    if args[:1] == ['bootout'] and len(args) == 2 and args[1].startswith(domain + '/'):
        label = args[1][len(domain) + 1:]
        done(0 if store['loaded'].pop(label, None) else 3)
    if args[:1] == ['bootstrap'] and len(args) == 3 and args[1] == domain:
        try:
            label = plistlib.loads(Path(args[2]).read_bytes())['Label']
        except Exception as error:
            done(5, err=f'Bootstrap failed: 5: Input/output error ({error})')
        if label in store['loaded']:
            done(5, err='Bootstrap failed: 5: Input/output error (service already loaded)')
        store['loaded'][label] = args[2]
        done()
    if args[:1] == ['print'] and len(args) == 2 and args[1].startswith(domain + '/'):
        label = args[1][len(domain) + 1:]
        if label not in store['loaded']:
            done(113, err=f'Could not find service "{label}" in domain for user gui: {os.getuid()}')
        exit_code = store['exits'].get(label)
        done(out=f'\tlast exit code = {"(never exited)" if exit_code is None else exit_code}')
    if args == ['print', domain]:
        done(out='\n'.join(['\tenvironment = {', *(f'\t\t{key} => {value}' for key, value in store['env'].items()), '\t}']))
    if args[:1] == ['setenv'] and len(args) == 3:
        store['env'][args[1]] = args[2]
        done()
    unexpected()


def mise():
    store = state['mise']
    if args == ['--version']:
        done(out='2026.10.0 macos-arm64')
    if args == ['ls', '--current', '--json']:
        done(out=json.dumps(store['ls']))
    if args == ['doctor']:
        done(store['doctor'])
    if args[:2] == ['settings', 'get'] and len(args) == 3:
        done(out=json.dumps(store['settings'].get(args[2], [])))
    if args[:2] == ['settings', 'add'] and len(args) == 4:
        store['settings'].setdefault(args[2], []).append(args[3])
        done()
    if args == ['prune', '--yes']:
        store['pruned'] += 1
        done()
    unexpected()


def npx():
    store = state['npx']
    if store['status'] is None:
        unexpected()
    store['calls'].append(args)
    done(store['status'])


def vp():
    # Vite+'s shims: managed runs Vite+'s runtimes, system_first hands off to PATH.
    store = state['vp']
    if args[:2] == ['env', 'current'] and len(args) == 4 and args[3] == '--json':
        key = 'node' if args[2] == 'node' else 'package_manager'
        done(out=json.dumps({key: {'mode': store['mode']}}))
    if args[:2] == ['env', 'which'] and len(args) == 3:
        directory = '.vite-plus/js_runtime/node/1/bin' if store['mode'] == 'managed' else '.local/share/mise/shims'
        done(out=str(home / directory / args[2]))
    if args in (['env', 'on'], ['env', 'off']):
        store['mode'] = 'managed' if args[1] == 'on' else 'system_first'
        done()
    unexpected()


def update_desktop_database():
    # Rebuilds the directory's mimeinfo.cache from its entries' MimeType keys.
    if len(args) != 1 or not Path(args[0]).is_dir():
        unexpected()
    handlers = {}
    for entry in sorted(Path(args[0]).glob('*.desktop')):
        for line in entry.read_text().splitlines():
            if line.startswith('MimeType='):
                for kind in filter(None, line[len('MimeType='):].split(';')):
                    handlers.setdefault(kind, []).append(entry.name)
    lines = [f'{kind}={";".join(names)};' for kind, names in sorted(handlers.items())]
    (Path(args[0]) / 'mimeinfo.cache').write_text('\n'.join(['[MIME Cache]', *lines, '']))
    done()


handlers = {'brew': brew, 'cf': cf, 'curl': curl, 'gh': gh, 'systemctl': systemctl, 'launchctl': launchctl,
            'mise': mise, 'npx': npx, 'vp': vp, 'sdkmanager': sdkmanager, 'update-desktop-database': update_desktop_database}
handlers.get(name, packages)()
