# Reference service for the RealWorld tasks: Go Gin + GORM + SQLite, built from the pinned commit (MIT).
# State lives inside the container: removing and re-creating the container gives an empty database.
ARG GO_IMAGE=mirror.gcr.io/library/golang:1.23-bookworm
ARG RUN_IMAGE=mirror.gcr.io/library/debian:bookworm-slim
FROM ${GO_IMAGE} AS build
ARG COMMIT=de2be2ab883217c609a22b3872f200d9fad9cfb9
WORKDIR /src
RUN git init -q . && git remote add origin https://github.com/gothinkster/golang-gin-realworld-example-app \
 && git fetch -q --depth 1 origin ${COMMIT} && git checkout -q FETCH_HEAD
RUN go mod download
RUN CGO_ENABLED=1 go build -o /out/app .

FROM ${RUN_IMAGE}
COPY --from=build /out/app /app
ENV PORT=8080 DB_PATH=/tmp/gin.db GIN_MODE=release
CMD ["/app"]
