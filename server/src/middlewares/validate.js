import { ApiError } from "../utils/ApiError.js";

//validate schema Returns a middleware: a function that creates a fn
export function validate(schema){
    return (req, res, next) => {
        const result = schema.safeParse(req.body);

        if(!result.success){
            const details= result.error.issues
                .map((i)=> `${i.path.join('.')}: ${i.message}`)
                .join('; ');
            throw new ApiError(400, 'VALIDATION_ERROR', details)
        }
        req.body = result.data;
        next();
    };
}