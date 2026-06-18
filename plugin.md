## delete a custom plugin

```shell
cd ~/Library/Application\ Support/app.yaak.desktop

sqlite3 db.sqlite ".tables"
sqlite3 db.sqlite ".schema plugins"
sqlite3 db.sqlite "select * from plugins;"
sqlite3 db.sqlite "delete from plugins where id = 'pg_xxx';"
```
