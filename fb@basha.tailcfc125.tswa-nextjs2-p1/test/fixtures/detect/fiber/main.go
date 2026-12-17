package main

func main() {
	app := fiber.New()
	app.Get("/", h)
	app.Listen(":3000")
}
