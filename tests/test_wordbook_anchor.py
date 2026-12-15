"""收藏一个「已存在但没有出处」的词条时必须补上歌曲/句子。

词表导入的条目只有 word/translation（song 为空），而单词本是按当前
歌曲过滤的：只按 word 去重直接返回，词条就永远进不了任何一首歌，
弹卡却已经显示「已收藏」——用户看到的就是「收藏了但一直不出现」。
"""

import json

import pytest

fastapi = pytest.importorskip("fastapi")
from fastapi.testclient import TestClient  # noqa: E402

LINE = '"F- the patriarchy," keychain on the ground'
SONG = "All Too Well (10 Minute Version)"


@pytest.fixture
def isolated_data(tmp_path, monkeypatch):
    data = tmp_path / "data"
    (data / "songs").mkdir(parents=True)
    (data / "wordbook.json").write_text(json.dumps([
        {"word": "keychain", "phonetic": "", "translation": "",
         "line": "", "song": "", "label": "", "line_index": -1,
         "ai": "", "group": "生詞本"},
    ], ensure_ascii=False), encoding="utf-8")
    (data / "favorites.json").write_text("[]", encoding="utf-8")
    # 词本路径是包内常量（parents[2]/data），光 chdir 不够——必须把常量
    # 指到 tmp，否则这些用例会写真实的 data/wordbook.json
    from lyric_agent import dictionary
    monkeypatch.setattr(dictionary, "_WORDBOOK_PATH", data / "wordbook.json")
    monkeypatch.chdir(tmp_path)
    monkeypatch.delenv("PUBLIC_MODE", raising=False)
    return data


@pytest.fixture
def client(isolated_data):
    from lyric_agent.api import create_app
    return TestClient(create_app())


def collect(client, song=SONG, line=LINE, line_index=19):
    r = client.post("/api/wordbook", json={
        "word": "keychain", "line": line,
        "song": song, "line_index": line_index})
    assert r.status_code == 200, r.text
    return r.json()


def test_collect_backfills_anchor_for_imported_word(client):
    collect(client)
    book = client.get("/api/wordbook", params={"song": SONG}).json()
    entry = next(e for e in book if e["word"] == "keychain")
    assert entry["song"] == SONG
    assert entry["line"] == LINE
    assert entry["line_index"] == 19
    assert entry["group"] == "生詞本"          # 导入分组不能被收藏冲掉


def test_collect_twice_keeps_single_entry(client):
    collect(client)
    collect(client)
    book = client.get("/api/wordbook", params={"song": SONG}).json()
    assert len([e for e in book if e["word"] == "keychain"]) == 1


def test_recollect_moves_entry_to_latest_song(client):
    collect(client, song="A", line="a", line_index=1)
    collect(client, song="B", line="b", line_index=2)
    assert client.get("/api/wordbook", params={"song": "A"}).json() == []
    entry = client.get("/api/wordbook", params={"song": "B"}).json()[0]
    assert entry["line"] == "b" and entry["line_index"] == 2


def test_note_and_translation_survive_recollect(client):
    from lyric_agent import dictionary
    dictionary.update_entry(
        "keychain", lambda e: e.update(note="钥匙扣", translation="钥匙链"))
    collect(client)
    entry = client.get("/api/wordbook", params={"song": SONG}).json()[0]
    assert entry["note"] == "钥匙扣"
    assert entry["translation"] == "钥匙链"


def test_collect_with_explicit_ai_is_stored(client):
    """弹卡上已显示 AI 解释时收藏，前端会把这段文字直接带过来——
    必须原样入库，单词本里才有「✨ 查看 AI 解释」可回看。"""
    r = client.post("/api/wordbook", json={
        "word": "keychain", "line": LINE, "song": SONG,
        "line_index": 19, "ai": "①语境义：钥匙扣\n②整句：把钥匙扣丢在地上"})
    assert r.status_code == 200, r.text
    entry = next(e for e in client.get("/api/wordbook", params={"song": SONG}).json()
                 if e["word"] == "keychain")
    assert entry["ai"].startswith("①语境义：钥匙扣")


def test_explicit_ai_never_overwrites_existing(client):
    client.post("/api/wordbook", json={
        "word": "keychain", "line": LINE, "song": SONG,
        "line_index": 19, "ai": "旧解释"})
    client.post("/api/wordbook", json={
        "word": "keychain", "line": LINE, "song": SONG,
        "line_index": 19, "ai": "新解释"})
    entry = client.get("/api/wordbook", params={"song": SONG}).json()[0]
    assert entry["ai"] == "旧解释"
