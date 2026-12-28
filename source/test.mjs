import assert from 'node:assert/strict';
import {trackInfo} from './names.js';
assert.deepEqual(trackInfo('Project - Example (Soul Version AI Cover) by @artist.mp3'),{artist:'Project',title:'EXAMPLE',note:'Soul Version AI Cover · @artist'});
assert.equal(trackInfo('Frekans - Dalga (prod. Studio).mp3').title,'DALGA');
assert.equal(trackInfo('Sıcaklık (cover).mp3').title,'SICAKLIK');
assert.equal(trackInfo('Song (Part II).wav').title,'SONG (PART II)');
