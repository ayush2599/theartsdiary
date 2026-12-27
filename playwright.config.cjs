const {defineConfig}=require('@playwright/test');
module.exports=defineConfig({testDir:'tests/e2e',timeout:60000,workers:1,retries:0,use:{baseURL:'http://127.0.0.1:3101',headless:true,trace:'retain-on-failure'},reporter:[['list'],['html',{open:'never'}]],webServer:{command:'node scripts/preview.cjs build 3101',url:'http://127.0.0.1:3101',reuseExistingServer:true,timeout:30000}});
