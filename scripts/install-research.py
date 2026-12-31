"""Install the pinned MIT-licensed last30days engine into the ignored project runtime."""
import io
import json
import os
from pathlib import Path, PurePosixPath
import shutil
import subprocess
import tempfile
import urllib.request
import zipfile

ROOT = Path(__file__).resolve().parent.parent
PIN = json.loads((ROOT / 'scripts/last30days-version.json').read_text())
DEST = ROOT / '.runtime/vendor-skills'


def python_runtime():
    candidates = [os.environ.get('KACHI_RESEARCH_PYTHON'), 'python3.13', 'python3.12', 'python3']
    for candidate in filter(None, candidates):
        binary = shutil.which(candidate)
        if not binary:
            continue
        try:
            subprocess.run([binary, '-c', 'import sys; assert sys.version_info >= (3,12)'],
                           check=True, timeout=5, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            return str(Path(binary).absolute())
        except (OSError, subprocess.SubprocessError):
            pass
    raise SystemExit('Python 3.12 이상을 설치하거나 KACHI_RESEARCH_PYTHON을 지정해주세요.')


def main():
    binary = python_runtime()
    DEST.mkdir(parents=True, exist_ok=True)
    marker = DEST / 'last30days/.installed-ref'
    if not marker.exists() or marker.read_text().strip() != PIN['ref']:
        request = urllib.request.Request(f"https://codeload.github.com/{PIN['repository']}/zip/{PIN['ref']}",
                                         headers={'User-Agent': 'Kachi-research-installer/1.0'})
        with urllib.request.urlopen(request, timeout=60) as response:
            archive = response.read(40_000_001)
        if len(archive) > 40_000_000:
            raise SystemExit('설치 파일 크기가 예상 범위를 넘었어요.')
        with tempfile.TemporaryDirectory(dir=DEST) as temporary:
            staging = Path(temporary) / 'last30days'
            staging.mkdir()
            with zipfile.ZipFile(io.BytesIO(archive)) as bundle:
                prefix = bundle.namelist()[0].split('/')[0] + '/'
                source = prefix + PIN['skillPath'] + '/'
                total = 0
                for member in bundle.infolist():
                    if member.is_dir():
                        continue
                    relative = member.filename[len(source):] if member.filename.startswith(source) else ('LICENSE' if member.filename == prefix + 'LICENSE' else None)
                    if not relative:
                        continue
                    path = PurePosixPath(relative)
                    if path.is_absolute() or '..' in path.parts or (member.external_attr >> 16) & 0o170000 == 0o120000:
                        raise SystemExit('안전하지 않은 설치 경로예요.')
                    total += member.file_size
                    if total > 80_000_000:
                        raise SystemExit('설치 파일의 압축 해제 크기가 너무 커요.')
                    target = staging.joinpath(*path.parts)
                    target.parent.mkdir(parents=True, exist_ok=True)
                    target.write_bytes(bundle.read(member))
            if not (staging / 'scripts/last30days.py').is_file() or not (staging / 'LICENSE').is_file():
                raise SystemExit('엔진 또는 라이선스를 찾지 못했어요.')
            (staging / '.installed-ref').write_text(PIN['ref'] + '\n')
            installed = DEST / 'last30days'
            if installed.exists():
                shutil.rmtree(installed)
            shutil.move(str(staging), installed)
    (DEST / 'python-runtime.txt').write_text(f'LAST30DAYS_PYTHON={binary}\n')
    print(f"last30days {PIN['version']} 설치 완료 · {PIN['ref'][:12]} · Python 3.12+")


if __name__ == '__main__':
    main()
