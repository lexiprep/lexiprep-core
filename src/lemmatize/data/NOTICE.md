# Spanish lemmatizer data

`es.smfc.gz` is a snapshot of the Spanish surface dictionary shipped in
[simplemma](https://github.com/adbar/simplemma) **2.0.0** (tag `v2.0.0`,
12 August 2026, [10.5281/zenodo.21904952](https://doi.org/10.5281/zenodo.21904952)).

- Upstream file: `simplemma/strategies/dictionaries/data/es.plzma`
- Upstream sha256: `60b1f842463430307e8f8ac54a032e8a415a3d2133e383d18e08c6d9032b177e`
- This file is that dictionary with the xz wrapper removed, then gzipped.
  Decompressed sha256: `fdcfb4351ca62da7a6b93555f46806ff14f41e7d2c4f642e0d727d430122c800`
- 823,840 form → lemma pairs. No other language from that revision is included.

Regenerate with `python3 scripts/snapshot-spanish-dictionary.py`. Nothing
downloads the list at runtime.

## License

simplemma's **code** is MIT. **This list is not**, and it is not relicensed
as MIT by being shipped here. It is derived from other databases. simplemma
2.0.0 names these, in its README and `licenses/` folder:

- Lemmatization lists by Michal Měchura — Open Database License (ODbL):
  https://opendatacommons.org/licenses/odbl/1-0/
- Wiktionary entries packaged by the Kaikki project
- FreeLing (data components; see FreeLing's COPYING)
- UniMorph
- Universal Dependencies train-split corrections — CC BY or CC BY-SA, depending
  on the treebank: https://universaldependencies.org/

The Polish (`PL_License.txt`) and Turkish (`TR_Source.txt`) notices in that
folder do not apply to Spanish and are not shipped. Ancient Greek and Latin
(CC BY-NC-SA) are not in this file.

Because the list mixes ODbL and CC BY-SA material, keep it under those terms:
attribute the sources above, and share a derivative of the list alike. That
obligation is on this data file, not on the TypeScript in this package.
