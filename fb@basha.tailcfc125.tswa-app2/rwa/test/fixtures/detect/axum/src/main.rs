#[tokio::main]
async fn main() {
    let app = Router::new().route("/health", get(health));
    let l = tokio::net::TcpListener::bind("0.0.0.0:3005").await.unwrap();
}
