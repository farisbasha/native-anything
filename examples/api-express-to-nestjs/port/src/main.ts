// NestJS port of the Conduit (RealWorld) backend. Models, helpers and config (src/legacy) are the original's;
// the HTTP layer (module wiring, controllers, guard, body parser, error filter) is rewritten for NestJS 11.
import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { NestExpressApplication } from "@nestjs/platform-express";
import { AppModule } from "./app.module";
import { AllExceptionsFilter } from "./common/all-exceptions.filter";

const { sequelize } = require("./legacy/models");

async function bootstrap() {
  try {
    await sequelize.sync({ alter: true });
    console.log("Connection with the database has been established.");
  } catch (error) {
    console.error("Unable to connect to the database:", error);
  }
  // bodyParser: false, because Nest would also parse urlencoded bodies; the original only had express.json()
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bodyParser: false, logger: ["error", "warn"] });
  app.enableCors(); // same `cors` package, same defaults as the original's cors()
  app.setGlobalPrefix("api", { exclude: [{ path: "/", method: 0 /* RequestMethod.GET */ }] });
  app.useGlobalFilters(new AllExceptionsFilter());
  const port = Number(process.env.PORT || 3001);
  await app.listen(port, "0.0.0.0");
  console.log(`Server running on http://localhost:${port}`);
}
bootstrap();
