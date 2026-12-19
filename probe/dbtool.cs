// Rig-side database tool for the HomeCinema original (C# 5, builds with csc of .NET Framework 4 and with Mono's mcs).
//   dbtool seed <HomeCinema.Data.dll> <connection>     the README's "add-migration initial; update-database": the
//                                                      original's own migrations Configuration and Seed, with automatic
//                                                      migrations switched on for this one call (the pin has no migration class)
//   dbtool backup <master-connection> <db> <file>      one snapshot of the seeded database
//   dbtool restore <master-connection> <db> <file>     back to the snapshot (both sides and every run start from it)
using System;
using System.Data.SqlClient;
using System.Reflection;
using System.Data.Entity.Infrastructure;
using System.Data.Entity.Migrations;

class DbTool
{
    static void Exec(string conn, string sql)
    {
        using (var c = new SqlConnection(conn))
        {
            c.Open();
            using (var cmd = new SqlCommand(sql, c)) { cmd.CommandTimeout = 300; cmd.ExecuteNonQuery(); }
        }
    }

    static int Main(string[] a)
    {
        switch (a[0])
        {
            case "seed":
                var asm = Assembly.LoadFrom(a[1]);
                var t = asm.GetType("HomeCinema.Data.Migrations.Configuration", true);
                var cfg = (DbMigrationsConfiguration)Activator.CreateInstance(t, true);
                cfg.AutomaticMigrationsEnabled = true;
                cfg.TargetDatabase = new DbConnectionInfo(a[2], "System.Data.SqlClient");
                new DbMigrator(cfg).Update();
                return 0;
            case "backup":
                Exec(a[1], "BACKUP DATABASE [" + a[2] + "] TO DISK = N'" + a[3] + "' WITH INIT, FORMAT");
                return 0;
            case "restore":
                Exec(a[1], "IF DB_ID(N'" + a[2] + "') IS NOT NULL ALTER DATABASE [" + a[2] + "] SET SINGLE_USER WITH ROLLBACK IMMEDIATE");
                Exec(a[1], "RESTORE DATABASE [" + a[2] + "] FROM DISK = N'" + a[3] + "' WITH REPLACE");
                Exec(a[1], "ALTER DATABASE [" + a[2] + "] SET MULTI_USER");
                return 0;
        }
        Console.Error.WriteLine("usage: dbtool seed|backup|restore ...");
        return 2;
    }
}
