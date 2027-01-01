"""Copy the static newsletter site into dist/."""
import shutil
from pathlib import Path

PROJECT = Path(__file__).resolve().parent.parent
SOURCE = PROJECT / "index.html"
OUTPUT = PROJECT / "dist"
STATIC_DIRECTORIES = ("assets", "src", "vendor")


def main():
    page = SOURCE.read_text(encoding="utf-8")
    if not page.lstrip().lower().startswith("<!doctype html>") or "</html>" not in page.lower():
        raise SystemExit(f"{SOURCE.name} is not a complete HTML document.")

    OUTPUT.mkdir(exist_ok=True)
    (OUTPUT / "index.html").write_text(page, encoding="utf-8")

    for directory_name in STATIC_DIRECTORIES:
        source_directory = PROJECT / directory_name
        if not source_directory.is_dir():
            raise SystemExit(f"Required site directory is missing: {directory_name}")

        shutil.copytree(
            source_directory,
            OUTPUT / directory_name,
            dirs_exist_ok=True,
        )

    print(f"Built site in {OUTPUT.relative_to(PROJECT)}/")


if __name__ == "__main__":
    main()
