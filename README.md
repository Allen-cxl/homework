# 英雄作业打卡站

这是一个可公网部署的单页作业打卡网站。孩子和家长访问同一个网址时，会共享同一份每日打卡数据。

## 本地启动

```bash
npm start
```

默认地址是 `http://localhost:4173`。

## 家庭口令

如果要给公网访问加一个简单口令，启动前设置环境变量：

```bash
$env:HOMEWORK_PASSCODE="caiziyi"
npm start
```

页面第一次访问接口时会提示输入口令，并保存在当前浏览器。

## 部署说明

需要一个支持 Node.js 20+ 的服务器或平台。部署时运行：

```bash
npm start
```

数据默认保存在当前目录的 `data` 文件夹。部署平台如果有“持久化磁盘/卷”，请把 `data` 目录放到持久化位置，或设置：

```bash
$env:HOMEWORK_DATA_DIR="D:\homework-data"
```
