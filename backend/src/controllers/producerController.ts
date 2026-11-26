import { pool } from "../config/database.ts";
import type { NextFunction, Request, Response } from "express";
import { logger } from "../utils/logger.ts";

const isMaintainer = (req: Request) => req.session.role === "maintainer";

/**
 * Checks that the logged-in admin may modify the given producer.
 * Maintainers may modify any producer; admins only the ones they created.
 * Sends the error response and returns false when not allowed.
 */
const checkOwnership = async (req: Request, res: Response, producerId: number): Promise<boolean> => {
    const result = await pool.query("SELECT created_by FROM producers WHERE id = $1", [producerId]);
    if (result.rows.length === 0) {
        logger.warn(`Producer with id ${producerId} not found`);
        res.status(404).json({ error: "Producer not found" });
        return false;
    }
    if (!isMaintainer(req) && result.rows[0].created_by !== req.session.userId) {
        logger.warn(`Admin ${req.session.username} tried to modify producer ${producerId} they do not own`);
        res.status(403).json({ error: "You can only modify locations you created" });
        return false;
    }
    return true;
};

export const createProducer = async (req: Request, res: Response, next: NextFunction) => {
    const { name, product, latitude, longitude } = req.body;
    try {
        const result = await pool.query(
            `INSERT INTO producers (name, product, location, created_by)
            VALUES ($1, $2, ST_SetSRID(ST_MakePoint($3, $4), 4326), $5)
            RETURNING id, name, product,
                ST_Y(location::geometry) as latitude,
                ST_X(location::geometry) as longitude,
                created_at, created_by`,
            [name, product, longitude, latitude, req.session.userId]
        );
        logger.info(`Producer created: ${name}`);
        res.status(201).json(result.rows[0]);
    } catch (err) {
        logger.error("Failed to create producer:", err);
        next(err);
    }
};

export const getProducers = async (_: Request, res: Response, next: NextFunction) => {
    try {
        const result = await pool.query(
            `SELECT id, name, product,
                ST_Y(location::geometry) as latitude,
                ST_X(location::geometry) as longitude,
                created_at, created_by
            FROM producers`
        );
        logger.info(`Fetched ${result.rows.length} producers`);
        res.json(result.rows);
    } catch (err) {
        logger.error("Failed to fetch producers:", err);
        next(err);
    }
};

export const deleteProducer = async (req: Request, res: Response, next: NextFunction) => {
    const producerId = Number(req.params.id);

    //Validate producedID
    if (!producerId || isNaN(producerId) || producerId <= 0) {
        res.status(400).json({ error: "Invalid producer ID" });
        return;
    }

    try {
        if (!(await checkOwnership(req, res, producerId))) return;

        const result = await pool.query(
            `DELETE FROM producers WHERE id = $1 RETURNING *`,
            [producerId]
        );
        
        if (result.rows.length === 0) {
            logger.warn(`Producer with id ${producerId} not found`);
            return res.status(404).json({ error: "Producer not found" });
        }
        
        logger.info(`Producer deleted: id ${producerId} (${result.rows[0].name})`);
        res.status(200).json({ message: "Producer deleted successfully", producer: result.rows[0] });
    } catch (err) {
        logger.error("Failed to delete producer:", err);
        next(err);
    }
};

export const updateProducer = async (req: Request, res: Response, next: NextFunction) => {
    const producerId = Number(req.params.id);

    if (!producerId || isNaN(producerId) || producerId <= 0) {
        res.status(400).json({ error: "Invalid producer ID" });
        return;
    }

    const { name, product, latitude, longitude } = req.body;

    try {
        if (!(await checkOwnership(req, res, producerId))) return;

        const result = await pool.query(
            `UPDATE producers 
            SET name = $1, product = $2, location = ST_SetSRID(ST_MakePoint($3, $4), 4326)
            WHERE id = $5
            RETURNING id, name, product,
                ST_Y(location::geometry) as latitude,
                ST_X(location::geometry) as longitude,
                created_at, created_by`,
            [name, product, longitude, latitude, producerId]
        );

        if (result.rows.length === 0) {
            logger.warn(`Producer with id ${producerId} not found`);
            res.status(404).json({ error: "Producer not found" });
            return;
        }

        logger.info(`Producer updated: id ${producerId}`);
        res.json(result.rows[0]);
    } catch (err) {
        logger.error("Failed to update producer:", err);
        next(err);
    }
};