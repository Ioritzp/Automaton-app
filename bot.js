import axios from 'axios';
import * as cheerio from 'cheerio';
import fs from 'fs/promises';

/*basic instructions for cheerio and html/css selection:
Direct tag selection -> '': $('h3') or $('h3 a' for nested ones).

class -> dot before class name: $('.price_color').

ID -> hash before ID name: $('#main_title').
*/

//telegram bot notification info
const TELEGRAM_BOT_TOKEN = 'your_telegram_bot_token_here';
const TELEGRAM_CHAT_ID = 'your telegram chat_id_here';


//interval variable
const scrapeInterval = 60 * 60 * 1000; 

async function scrapeData(page) {
    const BASE_URL = `https://www.fnac.es/n132181/Juegos-de-mesa/Juegos-de-mesa-de-estrategia`;

    try{
        const url = `${BASE_URL}?PageIndex=${page}`;
        console.log('Starting bot for data scrapping. Scrapped web: ' + url);

        //TODO: Avoid being blocked by the website by using a proxy or rotating user agents. the user-agent isnt working. 
        const {response} = await axios.get(url, {
            headers: {
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
                "Accept-Language": "es-ES,es;q=0.9",
                "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
                "Referer": "https://www.fnac.es/",
                "Connection": "keep-alive"
            }
        });
        const html = response.data;

        const $ = cheerio.load(html);
        
        const articleCollection = [];


        const pageTitle = $('title').text();
        console.log('Connection successful. Page title: ' + pageTitle);

        $('.Article-MosaicItem').each((index, element) => {
            const articleName = $(element).find('.thumbnail-TitleLink').attr('data-subcomponentid').text();
            const articleType = $(element).find('.thumbnail-sub').find('.span').text();
            const articlePrice = $(element).find('.thumbnail-price').text();

            console.log('data test: ' + `Article ${index + 1}: ${articleName} | Type: ${articleType} | Price: ${articlePrice}`);


            const articleObject = {
                id: index + 1,
                title: articleName,
                type: articleType,
                price: articlePrice,
                scrapedTime: new Date().toISOString()
            }
            articleCollection.push(articleObject);
      
        });

        return articleCollection;

    }
    catch (error) {
        console.error('Error occurred while scraping data: ' + error.message);
    }
}

async function scrapeAllPages() {
    const localStoredInventory = [];
    let page = 1;
    let allProducts = [];

    while (true){
        const products = await scrapeData(page);
        if (products.length === 0) break;
        allProducts = allProducts.concat(products);
        page++;
        
    }

     const jsonData = JSON.stringify(allProducts, null, 2);

    if (localStoredInventory.length > 0) {
        console.log('{localStoredInventory.length} articles found. Updating list');
        console.log('Checking previous data');

        let inventoryLog = "";
        try {
             inventoryLog = await fs.readFile('inventory.txt', 'utf-8');
        } catch (fileError) {
            console.log('No previous inventory file found. A new one will be created.');
        }

        let Report = `--- New inventory report --- (${new Date().toLocaleDateString()}) ---\n\n`;
        if(inventoryLog === "") {
            inventoryLog += `---Inventory log --- Last update:(${new Date().toLocaleDateString()})---\n`;
        }

        let newAdditionToLog = "";
        localStoredInventory.forEach(article => {

            if (!inventoryLog.includes(article.title)) {
                newAdditionToLog += `Title: ${article.title}\nPrice: ${article.price} \n ${article.type}\n ${article.scrapedTime}\n\n`;
            }
                
            Report += `Title: ${article.title}\nPrice: ${article.price} \n ${article.type}\n ${article.scrapedTime}\n\n`;

                
        });

        let telegramAlert = `New report generated! \n\n`;
        telegramAlert += Report;
        await sendTelegramAlert(telegramAlert);

        const UpdatedLog = inventoryLog + newAdditionToLog;
        await fs.writeFile('inventory.txt', Report, 'utf-8');
        await fs.writeFile('inventory_log.txt', UpdatedLog, 'utf-8');

    } else{
        console.log('No articles found.');
    }

    console.log('Data scrapped successfully. Saving to file articles.json. Wait');
    await fs.writeFile('articles.json', jsonData, 'utf-8');

    console.log('Data saved successfully to articles.json.');

    return allProducts;
}

async function sendTelegramAlert(message) {

    try{
        const telegramApiUrl = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`;

        await axios.post(telegramApiUrl, {
            chat_id: TELEGRAM_CHAT_ID,
            text: message,
            parse_mode: 'Markdown'

        });

        console.log('Telegram alert sent successfully.');
    } catch (error) {
        console.error('Error occurred while sending Telegram alert: ' + error.response?.data || error.message);
    }
}


scrapeAllPages().then(console.log);
/*
console.log('Initializing bot. Execution interval: ' + scrapeInterval / (60 * 1000) + ' minutes.');
scrapeData();
setInterval(scrapeData, scrapeInterval);
*/

//crontab (for linux/mac):
// 0 * * * * /usr/bin/node /path/to/bot.js

//with windows, task scheduler can be used to run the bot. 

