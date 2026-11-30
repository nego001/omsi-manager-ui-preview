#!/usr/bin/env python3
"""R05.3B Linux descriptor-relative publication lab. No caller paths or IPC."""
import contextlib
import hashlib
import io
import json
import os
import stat
import sys
import tempfile
import wave
from pathlib import Path

NAME = "negresco-export.wav"
PARENT = "selected"
CHUNK = 4096
MAX_BYTES = 32 * 1024 * 1024
SENTINEL = b"untouched outside fixture"
DIR_FLAGS = os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW | os.O_CLOEXEC
FILE_FLAGS = os.O_RDWR | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW | os.O_CLOEXEC


class Refused(Exception):
    pass


def require(ok):
    if not ok:
        raise Refused("DIRFD_PUBLICATION_REFUSED")


def digest(data):
    return hashlib.sha256(data).hexdigest()


def key(s):
    return (s.st_dev, s.st_ino)


def directory(s):
    require(stat.S_ISDIR(s.st_mode) and s.st_ino != 0)
    return key(s)


def regular(s):
    require(stat.S_ISREG(s.st_mode) and s.st_nlink == 1 and s.st_ino != 0)
    return key(s)


@contextlib.contextmanager
def descriptor(name, flags, parent=None, mode=0o600):
    fd = os.open(name, flags, mode, dir_fd=parent)
    try:
        yield fd
    finally:
        os.close(fd)


def publish_copy(rootfd, parentfd, data, expected, active, checkpoint, metrics):
    """Internal kernel: descriptors already held by trusted lab, fixed basename."""
    require(isinstance(data, bytes) and 44 <= len(data) <= MAX_BYTES)
    require(digest(data) == expected)
    # Only bounded PCM16 from the fixed lab; production parser remains separate.
    with wave.open(io.BytesIO(data), "rb") as wav:
        require(wav.getsampwidth() == 2 and wav.getnchannels() in (1, 2)
                and 8000 <= wav.getframerate() <= 96000 and wav.getnframes() > 0
                and len(wav.readframes(wav.getnframes())) ==
                wav.getnframes() * wav.getnchannels() * 2)
    parent_id = directory(os.fstat(parentfd))

    def check_parent():
        require(active())
        require(directory(os.fstat(parentfd)) == parent_id)
        require(directory(os.stat(PARENT, dir_fd=rootfd,
                                  follow_symlinks=False)) == parent_id)
        require(active())

    def check_file(fd, ident):
        check_parent()
        require(regular(os.fstat(fd)) == ident)
        require(regular(os.stat(NAME, dir_fd=parentfd,
                                follow_symlinks=False)) == ident)
        require(active())

    check_parent()
    checkpoint("before-open")
    # Even if namespace changes here, open is relative to the held parent.
    with descriptor(NAME, FILE_FLAGS, parentfd) as fd:
        metrics["opened"] += 1
        ident = regular(os.fstat(fd))
        checkpoint("after-open")
        check_file(fd, ident)
        pos = 0
        while pos < len(data):
            check_file(fd, ident)
            n = os.write(fd, data[pos:pos + CHUNK])
            require(0 < n <= CHUNK)
            pos += n
            metrics["written"] += n
            if metrics["writeCalls"] == 0:
                checkpoint("after-first-write")
            metrics["writeCalls"] += 1
            check_file(fd, ident)
        os.fsync(fd)
        check_file(fd, ident)
        require(os.fstat(fd).st_size == len(data))
        h = hashlib.sha256()
        pos = 0
        while pos < len(data):
            check_file(fd, ident)
            block = os.pread(fd, min(CHUNK, len(data)-pos), pos)
            require(block)
            h.update(block)
            pos += len(block)
        require(h.hexdigest() == expected)
        checkpoint("before-commit")
        check_file(fd, ident)
        os.fsync(parentfd)
        check_file(fd, ident)
        return {"status": "verified-copy", "sha256": expected,
                "bytes": len(data), "operationsEnabled": False}


def fixture():
    out = io.BytesIO()
    with wave.open(out, "wb") as wav:
        wav.setnchannels(1)
        wav.setsampwidth(2)
        wav.setframerate(48000)
        wav.writeframes(b"\x01\x00" * 8192)
    return out.getvalue()


def run_case(case):
    with tempfile.TemporaryDirectory(prefix="negresco-r053b-") as tmp:
        root = Path(tmp)
        selected, outside, retired = root / PARENT, root / "outside", root / "retired"
        selected.mkdir(mode=0o700)
        outside.mkdir(mode=0o700)
        sentinel = outside / NAME
        sentinel.write_bytes(SENTINEL)
        data = fixture()
        cancelled = False
        changed = False
        metrics = {"opened": 0, "written": 0, "writeCalls": 0}
        if case == "existing":
            (selected / NAME).write_bytes(SENTINEL)
        if case == "symlink":
            (selected / NAME).symlink_to(sentinel)

        def checkpoint(stage):
            nonlocal cancelled, changed
            if changed:
                return
            if case == "parent-before-open" and stage == "before-open":
                selected.rename(retired)
                selected.symlink_to(outside, target_is_directory=True)
            elif case == "parent-after-open" and stage == "after-open":
                selected.rename(retired)
                selected.mkdir()
                (selected / NAME).write_bytes(SENTINEL)
            elif case == "file-replaced" and stage == "after-open":
                (selected / NAME).rename(selected / "retired.wav")
                (selected / NAME).symlink_to(sentinel)
            elif case == "hardlink" and stage == "after-open":
                os.link(selected / NAME, selected / "alias.wav")
            elif case == "cancel-during-write" and stage == "after-first-write":
                cancelled = True
            elif case == "parent-during-write" and stage == "after-first-write":
                selected.rename(retired)
                selected.symlink_to(outside, target_is_directory=True)
            elif case == "tamper-before-commit" and stage == "before-commit":
                (selected / NAME).rename(selected / "retired.wav")
                (selected / NAME).write_bytes(SENTINEL)
            else:
                return
            changed = True

        with descriptor(str(root), DIR_FLAGS) as rootfd:
            with descriptor(PARENT, DIR_FLAGS, rootfd) as parentfd:
                try:
                    result = publish_copy(rootfd, parentfd, data,
                                          digest(data) if case != "bad-digest" else "0"*64,
                                          lambda: not cancelled, checkpoint, metrics)
                except (OSError, Refused, wave.Error):
                    result = None
        require(sentinel.read_bytes() == SENTINEL)
        if case == "normal":
            require(result is not None and (selected / NAME).read_bytes() == data)
            require(metrics["written"] == len(data))
        else:
            require(result is None)
            if case in ("existing", "symlink", "bad-digest"):
                require(metrics["opened"] == 0 and metrics["written"] == 0)
            elif case in ("parent-before-open", "parent-after-open", "file-replaced", "hardlink"):
                require(changed and metrics["opened"] == 1 and metrics["written"] == 0)
            elif case in ("cancel-during-write", "parent-during-write"):
                require(changed and metrics["written"] == CHUNK)
            elif case == "tamper-before-commit":
                require(changed and metrics["written"] == len(data))
                require((selected / NAME).read_bytes() == SENTINEL)
            if case == "existing":
                require((selected / NAME).read_bytes() == SENTINEL)
            if case == "parent-after-open":
                require((selected / NAME).read_bytes() == SENTINEL)
        return {"case": case, "outcome": "verified-copy" if result else "refused",
                "outsideUnchanged": True, **metrics}


def main():
    require(sys.platform == "linux" and len(sys.argv) == 1)
    cases = ("normal", "existing", "symlink", "bad-digest", "parent-before-open",
             "parent-after-open", "file-replaced", "hardlink", "cancel-during-write",
             "parent-during-write", "tamper-before-commit")
    rows = [run_case(case) for case in cases]
    print(json.dumps({"scope": "self-created-linux-fixtures", "passed": len(rows),
                      "cases": rows, "operationsEnabled": False}))


if __name__ == "__main__":
    main()
