import pool from '../db/database.js';

export const getAllMovies = async (req, res) => {

    const sql = /* sql */ `
        select 
        m.poster,
        m.title,
        m.year,
        ARRAY_AGG(g.name) AS genres,
        m.link,
        m.comment
        from movies m
        inner join movie_genres mg on m.movies_id = mg.movies_id
        inner join genres g on mg.genres_id = g.genres_id
        GROUP BY m.movies_id
    `

    try {
        const { rows } = await pool.query(sql)

        if(rows.length == 0) {
            return res.status(200).json({ message: 'К сожалению, библиотека еще пуста' })
        } else {
            console.log(
            {
                top2: rows.slice(0, 2)
            }
        )

        return res.status(200).json(rows)
        }

    } catch(err) {
        console.log(err)
    }
}

export const getMovies = async (req, res) => {
    const user = req.body.login

    const sql = /* sql */ `
        select 
        m.poster,
        m.title,
        m.year,
        ARRAY_AGG(g.genres_name) AS genres,
        m.link,
        ws.status,
        ws.started_at,
        ws.finished_at
        from watch_history ws
        inner join users s on ws.users_id = s.users_id
        inner join movies m on ws.movies_id = m.movies_id
        inner join movie_genres mg on m.movies_id = mg.movies_id
        inner join genres g on mg.genres_id = g.genres_id
        where s.login = $1
        GROUP BY m.movies_id, ws.status, ws.started_at, ws.finished_at
    `

    const values = [user]

    try {
        const { rows } = await pool.query(sql,values)

        if(rows.length == 0) {
            return res.status(200).json({ message: 'У вас нет фильмов, которые вы хотите посмотреть. Давайте добавим?' })
        } else {
                    console.log(
            {
                top2: rows.slice(0, 2)
            }
        )

        return res.status(200).json(rows)
        }

    } catch(err) {
        console.log(err)
    }
}

export const addMovies = async (req, res) => {
    const {users_id, title, year, link, comment, poster, genres_name} = req.body

    const genres_data = genres_name.split(",")

    let sql
    let values

    sql = /* sql */ `
        insert INTO movies (users_id, title, year, link, comment, poster)
        VALUES ($1, $2, $3, $4, $5, $6)
    `

    values = [users_id, title, year, link, comment, poster]

    try {
        await pool.query(sql, values) 

        sql = /* sql */ `
            select movies_id from movies
            where title = $1
        `
         values = [title]

        const {rows} = await pool.query(sql, values)

        const {movies_id} = rows[0]

        let genres_data_ids = []

        for(const genre of genres_data) {
            sql = /* sql */ `
                select genres_id
                from genres
                where genres_name = $1
            `

            values = [genre]

            const { rows } = await pool.query(sql, values)
            genres_data_ids.push(rows[0].genres_id)
        }

        for(const genres_id of genres_data_ids) {
            sql = /* sql */ `
            insert INTO movie_genres (movies_id, genres_id)
            VALUES ($1, $2)
        `

        values = [movies_id, genres_id]

        await pool.query(sql, values)

        }

        return res.status(200).json({ message: 'Фильм успешно добавлен' })

    } catch(err) {
        console.log(err)
    }
}

export const addRatings = async (req, res) => {
    const {movies_id, users_id, screenplay, directing, acting, atmosphere, sound, emotional_impact, comment} = req.body

    const sql = /* sql */ `
        insert INTO ratings (movies_id, users_id, screenplay, directing, acting, atmosphere, sound, emotional_impact, comment)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
    `

    const values = [movies_id, users_id, screenplay, directing, acting, atmosphere, sound, emotional_impact, comment]

    try {
        await pool.query(sql, values)

        return res.status(200).json({ message: 'Оценка добавлена' })
    } catch(err) {
        console.log(err)
    }
}

export const updateStatus = async (req, res) => {
    const {movies_id, users_id, status} = req.body

    try {

        const sql = /* sql */ `
            UPDATE watch_history
            SET status = $1
            where movies_id = $2
            and users_id = $3
        `

        const values = [status, movies_id, users_id]

        await pool.query(sql, values)
        return res.status(200).json({ message: 'Статус обновлён' })
    } catch(err) {
        console.log(err)
    }
}