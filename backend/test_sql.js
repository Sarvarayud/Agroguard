import initSqlJs from "sql.js";

async function run() {
  const SQL = await initSqlJs();
  const db = new SQL.Database();
  db.run("CREATE TABLE test (id int, name char);");
  db.run("INSERT INTO test VALUES (1, 'hello');");
  const stmt = db.prepare("SELECT * FROM test");
  if (stmt.step()) {
    console.log(stmt.getAsObject());
  }
}
run().catch(console.error);
