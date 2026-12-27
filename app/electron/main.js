const {app,BrowserWindow,protocol,net,shell,Menu}=require("electron");
const path=require("path"),{pathToFileURL}=require("url");
protocol.registerSchemesAsPrivileged([{scheme:"app",privileges:{standard:true,secure:true,supportFetchAPI:true,stream:true}}]);
app.whenReady().then(()=>{
  const root=path.join(__dirname,"..","www");
  protocol.handle("app",req=>{
    const file=path.join(root,decodeURIComponent(new URL(req.url).pathname));
    if(!file.startsWith(root+path.sep))return new Response("",{status:403});
    return net.fetch(pathToFileURL(file).toString());
  });
  Menu.setApplicationMenu(null);
  const win=new BrowserWindow({width:1200,height:800,minWidth:420,minHeight:560,backgroundColor:"#0b0e14",title:"Raqam Studio"});
  win.webContents.setWindowOpenHandler(({url})=>{if(url.startsWith("https:"))shell.openExternal(url);return{action:"deny"}});
  win.loadURL("app://studio/index.html");
});
app.on("window-all-closed",()=>app.quit());
