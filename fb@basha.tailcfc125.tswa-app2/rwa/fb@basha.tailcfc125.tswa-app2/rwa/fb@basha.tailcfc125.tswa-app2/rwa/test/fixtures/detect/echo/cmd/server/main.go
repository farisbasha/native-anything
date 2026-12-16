package main

func main() {
	e := echo.New()
	e.GET("/users", list)
	e.Logger.Fatal(e.Start(":1323"))
}
