const {test,expect}=require('@playwright/test');
for(const month of ['apr-2026','jun-2026']) test(month,async({page})=>{
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto('./');
 await page.selectOption('#mockPaper',month);
 await page.click('#mockBtn');
 const count=await page.evaluate(async month=>{
   const deck=window.CSCA.examPapers[month];
   for(const [i,q] of deck.entries()){
     const buttons=[...document.querySelectorAll('#choices .choice')];
     if(q.source.number!==i+1||buttons.length!==4||buttons.some((b,j)=>b.dataset.answer!==q.options[j]))throw Error('order '+i);
     if(document.querySelector('#prompt').textContent.includes('\\(')) throw Error('math '+i);
     buttons[q.options.indexOf(q.answer)].click();
     for(let t=0;t<100 && document.querySelector('#nextBtn').hidden;t++) await new Promise(resolve=>setTimeout(resolve,10));
     document.querySelector('#nextBtn').click();
   }
   return deck.length;
 },month);
 expect(count).toBe(48);
 expect(errors).toEqual([]);
 await expect(page.locator('#resultCorrect')).toHaveText('48');
});
test('archive in topics and random practice',async({page})=>{
 await page.goto('./');
 await page.click('#customBtn');
 const summary=await page.evaluate(()=>{
   const questions=window.CSCA.questions;
   const topics=[...document.querySelectorAll('#customTopicChoices input')];
   return [questions.length,new Set(questions.map(q=>q.id)).size,
     questions.filter(q=>q.archive).length,
     questions.every(q=>topics.some(t=>t.value===q.group)),
     topics.every(t=>Number(t.parentNode.querySelector('small').textContent)===questions.filter(q=>q.group===t.value).length),
     questions.some(q=>['apr-2026','jun-2026'].includes(q.source?.session))];
 });
 expect(summary).toEqual([1103,1103,105,true,true,false]);
 await page.reload();
 await page.click('#randomBtn');
 await expect(page.locator('#qcount')).toHaveText('1 / 1103');
 expect(await page.evaluate(()=>JSON.parse(localStorage.cscaActiveSession).deck.filter(id=>/^past-(dec-2025|jan-2026|mar-2026)-/.test(id)).length)).toBe(130);
});
test('random archive pattern and resume',async({page})=>{
 await page.goto('./');
 await page.selectOption('#mockPaper',{value:''});
 await page.click('#mockBtn');
 await expect(page.locator('#qcount')).toHaveText('1 / 48');
 const read=()=>page.evaluate(()=>JSON.parse(localStorage.cscaActiveSession));
 const saved=await read();
 expect(saved.examMode).toBe(true);
 expect(await page.evaluate(ids=>ids.map(id=>window.CSCA.questions.find(q=>q.id===id).group),saved.deck.slice(-3))).toEqual(['complex-numbers','sequences','probability']);
 await page.reload();
 await page.selectOption('#mockPaper',{value:''});
 await page.click('#mockBtn');
 expect((await read()).deck).toEqual(saved.deck);
});
