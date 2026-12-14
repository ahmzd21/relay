"""Unit tests for the translation agent's pure language-mapping logic.

The functions are compiled directly from agent.py so the test suite does not
require the LiveKit runtime or provider API keys to be installed.
"""
import ast
import os
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
with open(os.path.join(HERE, "agent.py"), encoding="utf-8") as fh:
    tree = ast.parse(fh.read(), filename="agent.py")

wanted_names = {"map_deepl_lang", "map_deepgram_lang"}
nodes = []
for node in tree.body:
    if isinstance(node, ast.Assign) and any(
        isinstance(t, ast.Name) and t.id == "LANG_MAP" for t in node.targets
    ):
        nodes.append(node)
    if isinstance(node, ast.FunctionDef) and node.name in wanted_names:
        nodes.append(node)

namespace = {}
exec(compile(ast.Module(body=nodes, type_ignores=[]), "agent.py", "exec"), namespace)

map_deepl_lang = namespace["map_deepl_lang"]
map_deepgram_lang = namespace["map_deepgram_lang"]
LANG_MAP = namespace["LANG_MAP"]


class LanguageMappingTests(unittest.TestCase):
    def test_lang_map_contains_core_languages(self):
        for code in ("en", "es", "de", "ar", "ur"):
            self.assertIn(code, LANG_MAP)

    def test_deepl_mapping(self):
        self.assertEqual(map_deepl_lang("en"), "EN-US")
        self.assertEqual(map_deepl_lang("pt"), "PT-PT")
        self.assertEqual(map_deepl_lang("ur"), "UR")
        self.assertEqual(map_deepl_lang("zh"), "ZH")

    def test_deepgram_supported_languages(self):
        for code in ("en", "es", "de", "ar", "ur"):
            self.assertEqual(map_deepgram_lang(code), code)

    def test_deepgram_falls_back_to_english(self):
        self.assertEqual(map_deepgram_lang("zh"), "en")
        self.assertEqual(map_deepgram_lang("fr"), "en")
        self.assertEqual(map_deepgram_lang("not-a-code"), "en")


if __name__ == "__main__":
    unittest.main()
