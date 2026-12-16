import {readFileSync,writeFileSync,mkdirSync,copyFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

process.chdir(fileURLToPath(new URL('.',import.meta.url)));
if (process.env.VERCEL && existsSync('dist/index.html') && existsSync('dist/assets/world.js')) {
  console.log('Using the checked-in dist build on Vercel.');
  process.exit(0);
}
const text = path => readFileSync(path,'utf8');
const data = (path, type) => 'data:'+type+';base64,'+readFileSync(path).toString('base64');
mkdirSync('dist/assets',{recursive:true});
const css=text('style.css').replace(/url\('(fonts\/[^']+\.ttf)'\)/g,
  (_,path)=>'url('+data(path,'font/ttf')+')');
const html=text('index.html')
  .replace(/ +<link rel="preload" href="fonts\/[^>]+>\n/g,'')
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>\n'+css+'\n</style>')
  .replace(/<script src="(app|motion).js"><\/script>/g,
    (_,name)=>'<script>\n'+text(name+'.js')+'\n</script>');
writeFileSync('dist/index.html',html);
for (const path of ['illustrations.js','sculpture.js']) {
  copyFileSync(path,'dist/'+path);
}
// A single optional classic script keeps the scene usable from a file URL.
// Only the hand shader samples the source. The fallback is a WebGL render.
const modules=['meadow','keyboard','hand','glass','stage'].map(
  part=>text('scene/'+part+'.js').replace('export function','function')
).join('\n');
const init="window.startWorld=async (canvas,gl)=>{const skin=new Image();skin.src='"+
  data('scene/skin-source.png','image/png')+"';await skin.decode();return createStage(THREE,canvas,gl,skin)};";
writeFileSync('dist/assets/world.js',text('vendor/three.min.js')+'\n;(()=>{\n'+modules+'\n'+init+'\n})();\n');
for(const file of ['favicon.svg','Arryaa_Oduru_Resume.pdf'])copyFileSync(file,'dist/assets/'+file);
for(const film of ['reveal.mp4','ambient.mp4'])copyFileSync('scene/'+film,'dist/assets/'+film);
copyFileSync('scene/still.webp','dist/assets/scene.webp');
copyFileSync('vendor/THREE-LICENSE.txt','dist/assets/THREE-LICENSE.txt');
copyFileSync('fonts/OFL.txt','dist/assets/OFL.txt');
console.log('Built dist/index.html and local scene assets.');
