// Synthetic public preview catalog
const samplingCatalog=Array.from({length:58},(_,i)=>{
 const [name,brand,category]=[['Chicken Seasoning','Demo Kitchen','Seasoning'],['Salad Dressing','Demo Foods','Dressing'],['Tomato Sauce','Demo Kitchen','Sauce'],['Mushroom Soup','Demo Kitchen','Soup'],['Fruit Filling','Demo Foods','Bakery'],['Mayonnaise','Demo Foods','Dressing']][i%6]
 const pack=[6,12,4,9,10,24][i%6],price=300+i*12
 return ['DEMO-'+String(i+1).padStart(3,'0'),name+' '+(100+100*Math.floor(i/6))+' g',brand,'Sampling',price,pack,category,false,+(price/pack).toFixed(2)]
})
