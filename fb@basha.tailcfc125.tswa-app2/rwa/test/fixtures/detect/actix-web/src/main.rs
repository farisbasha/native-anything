#[get("/hello")]
async fn hello() -> impl Responder { "hi" }
#[actix_web::main]
async fn main() { HttpServer::new(|| App::new().service(hello)).bind(("127.0.0.1", 8088)) }
