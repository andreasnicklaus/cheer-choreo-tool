import {
  CreationOptional,
  DataTypes,
  ForeignKey,
  InferAttributes,
  InferCreationAttributes,
  Model,
  NonAttribute,
} from "sequelize";
import User from "./user";
import db from "../db";

/**
 * @openapi
 * components:
 *  schemas:
 *    LoginHistory:
 *      type: object
 *      required:
 *      - id
 *      properties:
 *        id:
 *          type: string
 *          format: uuid
 *        UserId:
 *          type: string
 *          format: uuid
 */

/**
 * @typedef LoginHistory
 * @property {UUID} id
 * @property {UUID} UserId
 * @memberof module:Models
 */
class LoginHistory extends Model<
  InferAttributes<LoginHistory>,
  InferCreationAttributes<LoginHistory>
> {
  declare id: CreationOptional<string>;

  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;

  declare User: NonAttribute<User>;
  declare UserId: ForeignKey<User["id"]>;
}

LoginHistory.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  {
    sequelize: db,
  },
);

export default LoginHistory;
