package main

func main() {
	r := gin.Default()
	r.GET("/ping", ping)
	r.Run(":8090")
}
