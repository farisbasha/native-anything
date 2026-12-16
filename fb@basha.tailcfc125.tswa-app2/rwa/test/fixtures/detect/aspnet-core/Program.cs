var app = WebApplication.CreateBuilder(args).Build();
app.MapGet("/todos", () => new[] { 1 });
app.Run();
