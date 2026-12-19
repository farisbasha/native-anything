// Rig-side database tool for the HomeCinema original (C# 5, builds with csc of .NET Framework 4 and with Mono's mcs).
//   dbtool seed <HomeCinema.Data.dll> <connection>     the README's "add-migration initial; update-database": the
//                                                      original's own migrations Configuration and Seed, with automatic
//                                                      migrations switched on for this one call (the pin has no migration class)
// The seed draws names and e-mails from MockData's static Random; that Random is given a fixed seed first, so every run
// (and both sides, which restore the same snapshot of this database) has the same customers. Guid.NewGuid stays random:
// the judge masks UUIDs.
using System;
using System.Reflection;
using System.Data.Entity.Infrastructure;
using System.Data.Entity.Migrations;

class DbTool
{
    static int Main(string[] a)
    {
        if (a.Length != 3 || a[0] != "seed")
        {
            Console.Error.WriteLine("usage: dbtool seed <HomeCinema.Data.dll> <connection>");
            return 2;
        }
        var data = Assembly.LoadFrom(a[1]);
        var mock = Assembly.LoadFrom(System.IO.Path.Combine(System.IO.Path.GetDirectoryName(a[1]), "MockData.dll"));
        int seeded = 0;
        foreach (var type in mock.GetTypes())
            foreach (var f in type.GetFields(BindingFlags.Static | BindingFlags.Public | BindingFlags.NonPublic))
                if (f.FieldType == typeof(Random)) { f.SetValue(null, new Random(20151023)); seeded++; }
        Console.WriteLine("MockData Random fields seeded: " + seeded);
        if (seeded == 0) return 3;
        var t = data.GetType("HomeCinema.Data.Migrations.Configuration", true);
        var cfg = (DbMigrationsConfiguration)Activator.CreateInstance(t, true);
        cfg.AutomaticMigrationsEnabled = true;
        cfg.TargetDatabase = new DbConnectionInfo(a[2], "System.Data.SqlClient");
        new DbMigrator(cfg).Update();
        return 0;
    }
}
