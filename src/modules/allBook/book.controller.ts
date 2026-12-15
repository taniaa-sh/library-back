import express from 'express';
import { BookService } from './book.service';

const router = express.Router();
const bookService = new BookService();

router.post('/addBook', async (req, res) => {
    try {
        const title = req.body?.title?.trim() || undefined;
        const author = req.body?.author?.trim() || undefined;
        const genre = req.body?.genre?.trim() || undefined;
        const bookVideo = req.body?.bookVideo?.trim() || undefined;
        const bookPrimaryColor =
            req.body?.bookPrimaryColor?.trim() || undefined;
        const bookImage = req.body?.bookImage?.trim() || undefined;
        const description = req.body?.description?.trim() || undefined;
        const bookPdf = req.body?.bookPdf?.trim() || undefined;

        const totalNumberOfBooks = Number(req.body?.totalNumberOfBooks);

        if (!title) {
            return res.status(400).json({
                error: 'title is empty!',
            });
        }

        if (!author) {
            return res.status(400).json({
                error: 'author is empty!',
            });
        }

        if (!genre) {
            return res.status(400).json({
                error: 'genre is empty!',
            });
        }

        if (!bookVideo) {
            return res.status(400).json({
                error: 'bookVideo is empty!',
            });
        }

        if (!bookPrimaryColor) {
            return res.status(400).json({
                error: 'bookPrimaryColor is empty!',
            });
        }

        if (!bookImage) {
            return res.status(400).json({
                error: 'bookImage is empty!',
            });
        }

        if (
            req.body?.totalNumberOfBooks === undefined ||
            req.body?.totalNumberOfBooks === null ||
            req.body?.totalNumberOfBooks === '' ||
            !Number.isInteger(totalNumberOfBooks) ||
            totalNumberOfBooks < 0
        ) {
            return res.status(400).json({
                error: 'totalNumberOfBooks must be a non-negative integer!',
            });
        }

        if (!description) {
            return res.status(400).json({
                error: 'description is empty!',
            });
        }

        if (!bookPdf) {
            return res.status(400).json({
                error: 'bookPdf is empty!',
            });
        }

        const result = await bookService.addBook(
            title,
            author,
            genre,
            bookVideo,
            bookPrimaryColor,
            bookImage,
            totalNumberOfBooks,
            description,
            bookPdf
        );

        return res.status(201).json(result);
    } catch (err: any) {
        return res.status(err?.status || 500).json({
            message: 'Internal Server Error',
            error: err.message,
        });
    }
});

router.get('/getAll', async (req, res) => {
    const result = await bookService.getAll();

    return res.json(result);
});

router.get('/getBookById/:id', async (req, res) => {
    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                message: 'Invalid book ID',
            });
        }

        const result = await bookService.getBookById(id);

        return res.status(200).json(result);
    } catch (err: any) {
        return res.status(err?.status || 500).json({
            message: err?.message || 'Internal Server Error',
        });
    }
});

router.delete('/deleteBook/:id', async (req, res) => {
    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                message: 'Invalid book ID',
            });
        }

        const result = await bookService.deleteBook(id);

        return res.status(200).json(result);
    } catch (err: any) {
        return res.status(err?.status || 500).json({
            message: err?.message || 'Internal Server Error',
        });
    }
});

router.put('/updateBook/:id', async (req, res) => {
    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                message: 'Invalid book ID',
            });
        }

        const getValue = (key: string): string | undefined => {
            const value = req.body?.[key];
            return typeof value === 'string' ? value.trim() : undefined;
        };

        const rawTotalNumberOfBooks = req.body?.totalNumberOfBooks;

        let totalNumberOfBooks: number | undefined;

        if (
            rawTotalNumberOfBooks !== undefined &&
            rawTotalNumberOfBooks !== null &&
            rawTotalNumberOfBooks !== ''
        ) {
            totalNumberOfBooks = Number(rawTotalNumberOfBooks);

            if (
                !Number.isInteger(totalNumberOfBooks) ||
                totalNumberOfBooks < 0
            ) {
                return res.status(400).json({
                    message: 'totalNumberOfBooks must be a non-negative integer!',
                });
            }
        }

        const result = await bookService.updateBook(
            id,
            getValue('title'),
            getValue('author'),
            getValue('genre'),
            getValue('bookVideo'),
            getValue('bookPrimaryColor'),
            getValue('bookImage'),
            totalNumberOfBooks,
            getValue('description'),
            getValue('bookPdf')
        );

        return res.status(200).json(result);
    } catch (err: any) {
        return res.status(err?.status || 500).json({
            message: err?.message || 'Internal Server Error',
        });
    }
});

router.get('/recently-added', async (req, res) => {
    try {
        const result = await bookService.getRecentlyAddedBooks();

        return res.status(200).json({
            success: true,
            count: result.length,
            data: result,
        });
    } catch (err: any) {
        return res.status(err?.status || 500).json({
            message: err?.message || 'Internal Server Error',
        });
    }
});

router.get('/downloadPdf/:id', async (req, res) => {
    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                message: 'Invalid book ID',
            });
        }

        const result = await bookService.getBookPdf(id);

        return res.status(200).json({
            success: true,
            data: result,
        });
    } catch (err: any) {
        return res.status(err?.status || 500).json({
            message: err?.message || 'Internal Server Error',
        });
    }
});

router.get('/related/:id', async (req, res) => {
    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Invalid book ID',
            });
        }

        const limit = req.query.limit
            ? Number(req.query.limit)
            : 8;

        if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
            return res.status(400).json({
                success: false,
                message: 'Limit must be between 1 and 50',
            });
        }

        const result = await bookService.getRelatedBooks(id, limit);

        return res.status(200).json({
            success: true,
            count: result.length,
            data: result,
        });

    } catch (err: any) {
        return res.status(err?.status || 500).json({
            success: false,
            message: err?.message || 'Internal Server Error',
        });
    }
});


export default router;