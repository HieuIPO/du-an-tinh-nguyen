# Licensed fonts for test certificates

`NotoSans-Regular.ttf` and `NotoSans-Bold.ttf` are **full static TTF** faces from the official NotoSans-v2.015 release ZIP, archive entries `NotoSans/full/ttf/NotoSans-Regular.ttf` and `NotoSans/full/ttf/NotoSans-Bold.ttf`:
https://github.com/notofonts/latin-greek-cyrillic/releases/tag/NotoSans-v2.015

SHA-256 of bundled Regular TTF: `F5F552C8C5EDB61FE6EFB824BAF4D4DE47B1A8689AB4925FF43F7BD6A4EBECE5`.
SHA-256 of bundled Bold TTF: `3A08A47DAA00CADE516425C15C57615AEF2FD418EC9811A7B9F465088F92CC05`.
`OFL.txt` is the accompanying SIL Open Font License 1.1 from the same archive; retain it when redistributing this font. The full static face was chosen to render Vietnamese diacritics deterministically, with glyph availability checked when generating a synthetic PDF sample.

`NotoSerif-Regular.ttf` and `NotoSerif-Bold.ttf` are the **hinted static TTF** entries from the official [NotoSerif-v2.015 release](https://github.com/notofonts/latin-greek-cyrillic/releases/tag/NotoSerif-v2.015) archive (`NotoSerif/hinted/ttf/`). They are used for the administrative-style certificate; the separate `NotoSerif-OFL.txt` is copied from that archive and must accompany redistributed faces.

SHA-256 Noto Serif Regular: `19E72CD8D595FAE5BD74A5206F5D938512E1183D4FED7ABB1EC1BE1D7EFA5F88`.
SHA-256 Noto Serif Bold: `96656AA5CEC8F1D6FD0E804C1FAD397E1A1CFA082E6642124E0BDA68CD8363CE`.

QuestPDF 2026.9.2 is **not** licensed under this font's OFL. Its separate Community license allows this individual coursework/learning use; review the applicable license if the software's operator or purpose changes: https://www.questpdf.com/license/community.html . The renderer sets `LicenseType.Community` for this learning project.
