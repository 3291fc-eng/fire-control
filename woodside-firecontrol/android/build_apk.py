r"""Build FireControl.apk without Gradle: aapt2 -> javac -> d8 -> zipalign -> apksigner.
Tools come from ANDROID_BUILD_HOME (default C:\Users\test\android-build) holding jdk-17*\ and sdk\."""
import glob, os, pathlib, secrets, shutil, subprocess, sys, zipfile
from PIL import Image

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent
TOOLS = pathlib.Path(os.environ.get('ANDROID_BUILD_HOME', r'C:\Users\test\android-build'))
JDK = pathlib.Path(sorted(glob.glob(str(TOOLS / 'jdk-17*')))[-1])
SDK = TOOLS / 'sdk'
BT = SDK / 'build-tools' / '34.0.0'
JAR = SDK / 'platforms' / 'android-34' / 'android.jar'
OUT = pathlib.Path(os.environ.get('TEMP', str(HERE))) / 'firecontrol-apk-build'
APK = ROOT / 'FireControl.apk'
VERSION_NAME, VERSION_CODE = '3.1', '4'
env = dict(os.environ, JAVA_HOME=str(JDK), PATH=str(JDK / 'bin') + os.pathsep + os.environ['PATH'])


def run(*cmd):
    r = subprocess.run([str(c) for c in cmd], env=env, capture_output=True, text=True)
    if r.returncode:
        sys.exit('FAILED: %s\n%s\n%s' % (' '.join(map(str, cmd)), r.stdout, r.stderr))
    return r.stdout


shutil.rmtree(OUT, ignore_errors=True)
for d in ('assets', 'res', 'gen', 'classes', 'dex'):
    (OUT / d).mkdir(parents=True)

# 1. web assets: the FSC console wired to the in-app data layer (api.js) + bundled map data
sys.path.insert(0, str(HERE))
import web_bundle  # noqa: E402
web_bundle.write_bundle(OUT / 'assets', 'MOBILE')

# 2. launcher icons from the desktop icon
ico = Image.open(ROOT / 'assets' / 'firecontrol.ico')
ico.size = max(ico.ico.sizes())
ico = ico.convert('RGBA')
for dens, px in (('mdpi', 48), ('hdpi', 72), ('xhdpi', 96), ('xxhdpi', 144), ('xxxhdpi', 192)):
    d = OUT / 'res' / ('mipmap-' + dens)
    d.mkdir()
    ico.resize((px, px), Image.LANCZOS).save(d / 'ic_launcher.png')

# 3. resources + manifest
run(BT / 'aapt2.exe', 'compile', '--dir', OUT / 'res', '-o', OUT / 'res.zip')
run(BT / 'aapt2.exe', 'link', '-o', OUT / 'base.apk', '-I', JAR, '--manifest', HERE / 'AndroidManifest.xml',
    '-A', OUT / 'assets', '--java', OUT / 'gen', '--min-sdk-version', '24', '--target-sdk-version', '34',
    '--version-code', VERSION_CODE, '--version-name', VERSION_NAME, '-0', 'json', OUT / 'res.zip')

# 4. compile + dex
srcs = [str(p) for p in (HERE / 'src').rglob('*.java')] + [str(p) for p in (OUT / 'gen').rglob('*.java')]
run(JDK / 'bin' / 'javac.exe', '-source', '8', '-target', '8', '-bootclasspath', JAR, '-Xlint:-options',
    '-encoding', 'UTF-8', '-d', OUT / 'classes', *srcs)
classes = [str(p) for p in (OUT / 'classes').rglob('*.class')]
run(BT / 'd8.bat', '--release', '--min-api', '24', '--lib', JAR, '--output', OUT / 'dex', *classes)
shutil.copy(OUT / 'base.apk', OUT / 'unsigned.apk')
with zipfile.ZipFile(OUT / 'unsigned.apk', 'a', zipfile.ZIP_DEFLATED) as z:
    z.write(OUT / 'dex' / 'classes.dex', 'classes.dex')
run(BT / 'zipalign.exe', '-f', '-p', '4', OUT / 'unsigned.apk', OUT / 'aligned.apk')

# 5. sign (key kept in android\signing\, git-ignored - keep it to install future updates over this version)
sig = HERE / 'signing'
sig.mkdir(exist_ok=True)
ks, pw_file = sig / 'firecontrol.keystore', sig / 'password.txt'
if not ks.exists():
    pw_file.write_text(secrets.token_urlsafe(18), encoding='utf-8')
    pw = pw_file.read_text(encoding='utf-8').strip()
    run(JDK / 'bin' / 'keytool.exe', '-genkeypair', '-keystore', ks, '-alias', 'firecontrol', '-keyalg', 'RSA',
        '-keysize', '3072', '-validity', '10000', '-storepass', pw, '-keypass', pw,
        '-dname', 'CN=Fire Control, O=Woodside Technology Limited t/a MaydayUK')
pw = pw_file.read_text(encoding='utf-8').strip()
run(BT / 'apksigner.bat', 'sign', '--ks', ks, '--ks-key-alias', 'firecontrol', '--ks-pass', 'pass:' + pw,
    '--key-pass', 'pass:' + pw, '--out', APK, OUT / 'aligned.apk')
print(run(BT / 'apksigner.bat', 'verify', '--verbose', APK).splitlines()[:4])
print('Built', APK, APK.stat().st_size, 'bytes')
