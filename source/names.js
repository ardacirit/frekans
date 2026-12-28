// Keep recording credits without stretching the headline to fit a long filename.
export function trackInfo(filename) {
 const notes=[];
 const clean=filename.replace(/\.[^.]+$/, '')
  .replace(/\s+by\s+(@[\w.]+)\s*$/i, (_,user)=>{notes.push(user);return ''})
  .replace(/\s*\(([^()]*)\)/g, (match,tag)=>{
   if (!/\b(prod|official|version|cover|remix|live|audio|lyrics|visualizer)\b/i.test(tag)) return match;
   notes.unshift(tag.trim());return '';
  }).trim();
 const parts=clean.split(/\s+[-–—]\s+/);
 const artist=parts.length>1?parts.shift().slice(0,56):'';
 return {title:parts.join(' - ').toUpperCase().slice(0,64),artist,note:notes.join(' · ').slice(0,80)};
}
